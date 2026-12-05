package org.digitalducks.barsdag.user;

import java.time.LocalDateTime;

public record UserResponse(Long id, String username, Role role, boolean enabled, LocalDateTime createdAt) {

    static UserResponse from(User user) {
        return new UserResponse(user.getId(), user.getUsername(), user.getRole(), user.isEnabled(), user.getCreatedAt());
    }
}
