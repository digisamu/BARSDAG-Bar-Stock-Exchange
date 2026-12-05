package org.digitalducks.barsdag.backup;

import org.digitalducks.barsdag.common.ApiException;
import org.digitalducks.barsdag.config.BarsdagProperties;
import org.digitalducks.barsdag.drink.DayClosedEvent;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.transaction.event.TransactionalEventListener;

import javax.sql.DataSource;
import java.io.IOException;
import java.io.UncheckedIOException;
import java.nio.file.AtomicMoveNotSupportedException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.StandardCopyOption;
import java.sql.Connection;
import java.sql.SQLException;
import java.sql.Statement;
import java.time.Clock;
import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.Comparator;
import java.util.List;
import java.util.regex.Pattern;
import java.util.stream.Stream;

/**
 * Copies the embedded database into a zip file while the app keeps running. A backup is made every time a business
 * day is closed (by hand or automatically), and an admin can make one at any time. Only the newest
 * {@code barsdag.backup.keep} files are kept.
 * <p>
 * PostgreSQL has its own tools (pg_dump), so this only works with the embedded H2 database.
 */
@Service
public class BackupService {

    private static final Logger log = LoggerFactory.getLogger(BackupService.class);
    private static final Pattern NAME = Pattern.compile("barsdag-\\d{8}-\\d{6}\\.zip");
    private static final DateTimeFormatter STAMP = DateTimeFormatter.ofPattern("yyyyMMdd-HHmmss");

    private final DataSource dataSource;
    private final Clock clock;
    private final Path folder;
    private final int keep;
    private final boolean supported;

    public BackupService(DataSource dataSource, Clock clock, BarsdagProperties properties,
                         @Value("${spring.datasource.url:}") String databaseUrl) {
        this.dataSource = dataSource;
        this.clock = clock;
        this.folder = properties.backupFolder();
        this.keep = properties.backup().keep();
        this.supported = databaseUrl.startsWith("jdbc:h2:") && !databaseUrl.startsWith("jdbc:h2:mem:");
    }

    public boolean isSupported() {
        return supported;
    }

    public synchronized BackupFile create() {
        requireSupported();
        String name = "barsdag-" + LocalDateTime.now(clock).format(STAMP) + ".zip";
        Path target = folder.resolve(name);
        if (Files.exists(target)) {
            throw ApiException.conflict("A backup was made a moment ago. Try again in a second.");
        }
        Path partial = folder.resolve(name + ".part");
        try {
            Files.createDirectories(folder);
            try (Connection connection = dataSource.getConnection();
                 Statement statement = connection.createStatement()) {
                statement.execute("BACKUP TO '" + partial.toAbsolutePath().toString().replace("'", "''") + "'");
            }
            moveIntoPlace(partial, target);
            BackupFile backup = describe(target);
            log.info("Backed up the database to {} ({} KB)", target.toAbsolutePath(), backup.sizeBytes() / 1024);
            removeOld();
            return backup;
        } catch (SQLException ex) {
            deleteQuietly(partial);
            throw new IllegalStateException("The database could not be backed up: " + ex.getMessage(), ex);
        } catch (IOException ex) {
            deleteQuietly(partial);
            throw new UncheckedIOException("The backup could not be written to " + folder.toAbsolutePath(), ex);
        }
    }

    /** Newest first. */
    public List<BackupFile> list() {
        requireSupported();
        if (!Files.isDirectory(folder)) {
            return List.of();
        }
        return backups().map(this::describe).toList();
    }

    public Path file(String name) {
        requireSupported();
        Path file = folder.resolve(name);
        if (!NAME.matcher(name).matches() || !Files.isRegularFile(file)) {
            throw ApiException.notFound("There is no backup called " + name + ".");
        }
        return file;
    }

    @TransactionalEventListener(fallbackExecution = true)
    public void afterDayClosed(DayClosedEvent event) {
        if (!supported) {
            return;
        }
        try {
            create();
        } catch (RuntimeException ex) {
            log.error("The backup after closing {} failed", event.day(), ex);
        }
    }

    private void requireSupported() {
        if (!supported) {
            throw ApiException.conflict(
                    "Built-in backups only work with the embedded database. Back up PostgreSQL with pg_dump.");
        }
    }

    private Stream<Path> backups() {
        try (Stream<Path> files = Files.list(folder)) {
            return files.filter(file -> NAME.matcher(file.getFileName().toString()).matches())
                    .sorted(Comparator.comparing((Path file) -> file.getFileName().toString()).reversed())
                    .toList()
                    .stream();
        } catch (IOException ex) {
            throw new UncheckedIOException(ex);
        }
    }

    private void removeOld() {
        backups().skip(keep).forEach(old -> {
            deleteQuietly(old);
            log.info("Removed old backup {}", old.getFileName());
        });
    }

    private BackupFile describe(Path file) {
        try {
            return new BackupFile(file.getFileName().toString(), Files.size(file),
                    LocalDateTime.ofInstant(Files.getLastModifiedTime(file).toInstant(), clock.getZone()));
        } catch (IOException ex) {
            throw new UncheckedIOException(ex);
        }
    }

    private static void moveIntoPlace(Path from, Path to) throws IOException {
        try {
            Files.move(from, to, StandardCopyOption.ATOMIC_MOVE);
        } catch (AtomicMoveNotSupportedException ex) {
            Files.move(from, to);
        }
    }

    private static void deleteQuietly(Path file) {
        try {
            Files.deleteIfExists(file);
        } catch (IOException ex) {
            log.warn("Could not delete {}: {}", file, ex.getMessage());
        }
    }
}
