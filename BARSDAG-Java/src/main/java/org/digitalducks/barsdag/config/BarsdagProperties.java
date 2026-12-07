package org.digitalducks.barsdag.config;

import jakarta.validation.Valid;
import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.boot.context.properties.bind.DefaultValue;
import org.springframework.validation.annotation.Validated;

import java.math.BigDecimal;
import java.nio.file.Path;
import java.time.Duration;
import java.util.List;

/**
 * Everything a venue can tune, bound from {@code barsdag.*} in application.properties
 * (or the matching BARSDAG_* environment variables).
 */
@Validated
@ConfigurationProperties("barsdag")
public record BarsdagProperties(
        /* Folder for everything the app keeps: database, login key, logs, backups. */
        @DefaultValue("./data") @NotBlank String dataDir,
        @DefaultValue("BARSDAG") @NotBlank String barName,
        @DefaultValue("") String currency,
        @DefaultValue("false") boolean seedDemoDrinks,
        /* Orders and reports roll over to a new day at this hour, so a night that runs past midnight stays one day. */
        @DefaultValue("6") @Min(0) @Max(23) int businessDayStartHour,
        /* Close the previous business day by itself once the next one has started, if nobody did it by hand. */
        @DefaultValue("true") boolean autoCloseDay,
        @DefaultValue @Valid Admin admin,
        @DefaultValue @Valid Security security,
        @DefaultValue @Valid Pricing pricing,
        @DefaultValue @Valid Backup backup,
        @DefaultValue @Valid Cors cors) {

    public BarsdagProperties {
        currency = currency == null ? "" : currency.strip();
    }

    /** Where backups go: {@code barsdag.backup.dir}, or {@code <data-dir>/backups}. */
    public Path backupFolder() {
        return backup.dir().isBlank() ? Path.of(dataDir, "backups") : Path.of(backup.dir());
    }

    /**
     * @param resetPassword recovery switch: on startup, give this admin account the configured password (or a new
     *                      random one), re-enabling it if needed. Turn it off again afterwards.
     */
    public record Admin(
            @DefaultValue("admin") @NotBlank String username,
            @DefaultValue("") String password,
            @DefaultValue("false") boolean resetPassword) {

        public Admin {
            password = password == null ? "" : password;
        }
    }

    /**
     * @param maxFailedLogins wrong passwords in a row (per username and device) before a {@code loginLockout} pause
     */
    public record Security(
            @DefaultValue("") String jwtSecret,
            @DefaultValue("12h") @NotNull Duration tokenTtl,
            @DefaultValue("5") @Min(1) int maxFailedLogins,
            @DefaultValue("1m") @NotNull Duration loginLockout) {

        public Security {
            jwtSecret = jwtSecret == null ? "" : jwtSecret;
        }
    }

    /**
     * @param dir  folder for backup files; empty means {@code <data-dir>/backups}
     * @param keep how many backup files to keep; older ones are deleted
     */
    public record Backup(
            @DefaultValue("") String dir,
            @DefaultValue("30") @Min(1) int keep) {

        public Backup {
            dir = dir == null ? "" : dir.strip();
        }
    }

    /**
     * @param allowedOrigins other websites (e.g. {@code https://board.example.com}) whose pages may call the API
     *                       from the browser. Empty: only this app's own pages.
     */
    public record Cors(@DefaultValue List<String> allowedOrigins) {

        public Cors {
            allowedOrigins = allowedOrigins == null ? List.of() : allowedOrigins.stream()
                    .map(String::strip)
                    .filter(origin -> !origin.isEmpty())
                    .toList();
        }
    }

    public record Pricing(
            @DefaultValue("0.02") @NotNull @DecimalMin("0") @DecimalMax("0.5") BigDecimal demandStep,
            @DefaultValue("0.02") @NotNull @DecimalMin("0") @DecimalMax("0.5") BigDecimal competitorStep,
            @DefaultValue("0.70") @NotNull @DecimalMin("0.01") @DecimalMax("1") BigDecimal floorRatio,
            @DefaultValue("1.30") @NotNull @DecimalMin("1") @DecimalMax("10") BigDecimal ceilingRatio,
            @DefaultValue("10m") @NotNull Duration adjustInterval,
            @DefaultValue("0.01") @NotNull @DecimalMin("0") @DecimalMax("0.5") BigDecimal driftStep,
            @DefaultValue("8") @Min(1) int hotThreshold,
            @DefaultValue("3") @Min(0) int quietThreshold,
            /* Days of price history kept for the charts. */
            @DefaultValue("30") @Min(1) int historyDays) {

        public Pricing {
            if (adjustInterval != null && (adjustInterval.isNegative() || adjustInterval.isZero())) {
                throw new IllegalArgumentException("barsdag.pricing.adjust-interval must be positive");
            }
            if (quietThreshold > hotThreshold) {
                throw new IllegalArgumentException(
                        "barsdag.pricing.quiet-threshold must not be greater than barsdag.pricing.hot-threshold");
            }
        }
    }
}
