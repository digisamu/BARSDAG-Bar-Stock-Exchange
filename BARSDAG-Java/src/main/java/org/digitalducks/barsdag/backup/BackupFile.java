package org.digitalducks.barsdag.backup;

import java.time.LocalDateTime;

public record BackupFile(String name, long sizeBytes, LocalDateTime createdAt) {
}
