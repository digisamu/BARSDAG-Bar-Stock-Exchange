package org.digitalducks.barsdag.user;

import org.digitalducks.barsdag.common.ApiException;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.security.core.userdetails.UserDetailsService;
import org.springframework.security.core.userdetails.UsernameNotFoundException;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Clock;
import java.time.LocalDateTime;
import java.util.List;

@Service
@Transactional
public class UserService implements UserDetailsService {

    private final UserRepository users;
    private final PasswordEncoder passwordEncoder;
    private final Clock clock;

    public UserService(UserRepository users, PasswordEncoder passwordEncoder, Clock clock) {
        this.users = users;
        this.passwordEncoder = passwordEncoder;
        this.clock = clock;
    }

    @Override
    @Transactional(readOnly = true)
    public UserDetails loadUserByUsername(String username) {
        User user = users.findByUsernameIgnoreCase(username)
                .orElseThrow(() -> new UsernameNotFoundException("No such user"));
        return org.springframework.security.core.userdetails.User.withUsername(user.getUsername())
                .password(user.getPasswordHash())
                .roles(user.getRole().name())
                .disabled(!user.isEnabled())
                .build();
    }

    @Transactional(readOnly = true)
    public List<UserResponse> list() {
        return users.findAllByOrderByUsernameAsc().stream().map(UserResponse::from).toList();
    }

    @Transactional(readOnly = true)
    public UserResponse get(String username) {
        return UserResponse.from(users.findByUsernameIgnoreCase(username)
                .orElseThrow(() -> ApiException.notFound("User " + username + " not found.")));
    }

    public UserResponse create(String username, String password, Role role) {
        String name = username.strip();
        if (users.existsByUsernameIgnoreCase(name)) {
            throw ApiException.conflict("The username " + name + " is already taken.");
        }
        User user = new User(name, passwordEncoder.encode(password), role, LocalDateTime.now(clock));
        return UserResponse.from(users.save(user));
    }

    /**
     * Changes role, enabled flag and/or password; null means "leave as is".
     * Nobody can lock themselves out, and the venue always keeps at least one active admin.
     */
    public UserResponse update(Long id, Role role, Boolean enabled, String password, String actingUsername) {
        User user = find(id);
        boolean self = user.getUsername().equalsIgnoreCase(actingUsername);

        if (role != null && role != user.getRole()) {
            if (self) {
                throw ApiException.badRequest("You cannot change your own role.");
            }
            requireAnotherActiveAdmin(user);
            user.setRole(role);
        }
        if (enabled != null && enabled != user.isEnabled()) {
            if (self) {
                throw ApiException.badRequest("You cannot disable your own account.");
            }
            if (!enabled) {
                requireAnotherActiveAdmin(user);
            }
            user.setEnabled(enabled);
        }
        if (password != null && !password.isEmpty()) {
            user.setPasswordHash(passwordEncoder.encode(password));
        }
        return UserResponse.from(user);
    }

    public void delete(Long id, String actingUsername) {
        User user = find(id);
        if (user.getUsername().equalsIgnoreCase(actingUsername)) {
            throw ApiException.badRequest("You cannot delete your own account.");
        }
        requireAnotherActiveAdmin(user);
        users.delete(user);
    }

    public void changeOwnPassword(String username, String currentPassword, String newPassword) {
        User user = users.findByUsernameIgnoreCase(username)
                .orElseThrow(() -> ApiException.notFound("User " + username + " not found."));
        if (!passwordEncoder.matches(currentPassword, user.getPasswordHash())) {
            throw ApiException.badRequest("The current password is not correct.");
        }
        user.setPasswordHash(passwordEncoder.encode(newPassword));
    }

    /** Creates the first admin on an empty database. Returns false if there are already users. */
    public boolean createInitialAdmin(String username, String password) {
        if (users.count() > 0) {
            return false;
        }
        users.save(new User(username.strip(), passwordEncoder.encode(password), Role.ADMIN, LocalDateTime.now(clock)));
        return true;
    }

    /** Recovery for a forgotten admin password: (re)creates the account as an enabled admin with this password. */
    public void resetAdmin(String username, String password) {
        users.findByUsernameIgnoreCase(username.strip()).ifPresentOrElse(user -> {
            user.setPasswordHash(passwordEncoder.encode(password));
            user.setRole(Role.ADMIN);
            user.setEnabled(true);
        }, () -> users.save(new User(username.strip(), passwordEncoder.encode(password), Role.ADMIN,
                LocalDateTime.now(clock))));
    }

    private User find(Long id) {
        return users.findById(id).orElseThrow(() -> ApiException.notFound("User " + id + " not found."));
    }

    private void requireAnotherActiveAdmin(User user) {
        if (user.isActiveAdmin() && users.countByRoleAndEnabledTrue(Role.ADMIN) <= 1) {
            throw ApiException.badRequest("This is the last active admin. Make someone else an admin first.");
        }
    }
}
