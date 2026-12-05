package org.digitalducks.barsdag.user;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

/** Staff accounts. Admin only (see SecurityConfig). There is no public sign-up. */
@RestController
@RequestMapping("/api/users")
public class UserController {

    static final String USERNAME_PATTERN = "[A-Za-z0-9._-]{3,50}";
    static final String USERNAME_MESSAGE = "use 3-50 letters, digits, dots, dashes or underscores";

    private final UserService userService;

    public UserController(UserService userService) {
        this.userService = userService;
    }

    @GetMapping
    public List<UserResponse> list() {
        return userService.list();
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public UserResponse create(@Valid @RequestBody CreateUserRequest request) {
        return userService.create(request.username(), request.password(), request.role());
    }

    @PutMapping("/{id}")
    public UserResponse update(@PathVariable Long id, @Valid @RequestBody UpdateUserRequest request,
                               Authentication authentication) {
        return userService.update(id, request.role(), request.enabled(), request.password(), authentication.getName());
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(@PathVariable Long id, Authentication authentication) {
        userService.delete(id, authentication.getName());
    }

    public record CreateUserRequest(
            @NotBlank @Pattern(regexp = USERNAME_PATTERN, message = USERNAME_MESSAGE) String username,
            @NotBlank @Size(min = 6, max = 72) String password,
            @NotNull Role role) {
    }

    /** Every field is optional; only the ones that are sent are changed. */
    public record UpdateUserRequest(
            Role role,
            Boolean enabled,
            @Size(min = 6, max = 72) String password) {
    }
}
