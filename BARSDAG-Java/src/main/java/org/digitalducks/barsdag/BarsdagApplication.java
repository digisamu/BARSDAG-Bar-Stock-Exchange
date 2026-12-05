package org.digitalducks.barsdag;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.boot.context.properties.ConfigurationPropertiesScan;
import org.springframework.scheduling.annotation.EnableScheduling;

import java.nio.file.Files;
import java.nio.file.Path;

@SpringBootApplication
@ConfigurationPropertiesScan
@EnableScheduling
public class BarsdagApplication {

    private static final String SOCKET_DIR_PROPERTY = "jdk.net.unixdomain.tmpdir";

    public static void main(String[] args) {
        avoidBlockedTempSocketsOnWindows();
        SpringApplication.run(BarsdagApplication.class, args);
    }

    /**
     * On Windows the JDK creates a short-lived AF_UNIX socket file in %TEMP% for every network selector,
     * so the web server cannot start without it. Some endpoint-security setups block such sockets inside
     * %TEMP%, and startup then fails with "Unable to establish loopback connection". The shared Public
     * folder is used instead, unless a folder was chosen with -Djdk.net.unixdomain.tmpdir=...
     * This must run before anything opens a network selector.
     */
    private static void avoidBlockedTempSocketsOnWindows() {
        if (!System.getProperty("os.name", "").startsWith("Windows") || System.getProperty(SOCKET_DIR_PROPERTY) != null) {
            return;
        }
        String publicDir = System.getenv("PUBLIC");
        if (publicDir != null && Files.isDirectory(Path.of(publicDir)) && Files.isWritable(Path.of(publicDir))) {
            System.setProperty(SOCKET_DIR_PROPERTY, publicDir);
        }
    }
}
