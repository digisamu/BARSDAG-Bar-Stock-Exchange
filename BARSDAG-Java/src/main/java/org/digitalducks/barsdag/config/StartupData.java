package org.digitalducks.barsdag.config;

import org.digitalducks.barsdag.drink.DrinkService;
import org.digitalducks.barsdag.user.UserService;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.stereotype.Component;

import java.security.SecureRandom;

/** First-start setup: the first admin account and, if asked for, a demo menu. */
@Component
public class StartupData implements ApplicationRunner {

    private static final Logger log = LoggerFactory.getLogger(StartupData.class);
    private static final String PASSWORD_ALPHABET = "abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789";

    private final BarsdagProperties properties;
    private final UserService userService;
    private final DrinkService drinkService;

    public StartupData(BarsdagProperties properties, UserService userService, DrinkService drinkService) {
        this.properties = properties;
        this.userService = userService;
        this.drinkService = drinkService;
    }

    @Override
    public void run(ApplicationArguments args) {
        setUpAdmin();
        if (properties.seedDemoDrinks()) {
            drinkService.addDemoDrinksIfEmpty();
        }
    }

    private void setUpAdmin() {
        BarsdagProperties.Admin admin = properties.admin();
        boolean generated = admin.password().isBlank();
        String password = generated ? randomPassword() : admin.password();

        if (admin.resetPassword()) {
            userService.resetAdmin(admin.username(), password);
            announce("Password reset for the admin account", admin.username(), password, generated);
            log.warn("barsdag.admin.reset-password is on: turn it off again, or the password is reset at every start.");
        } else if (userService.createInitialAdmin(admin.username(), password)) {
            announce("First start: created the admin account", admin.username(), password, generated);
        }
    }

    private static void announce(String what, String username, String password, boolean generated) {
        if (!generated) {
            log.info("{} '{}' with the configured password", what, username);
            return;
        }
        log.warn("""

                ==============================================================
                 {}
                   username: {}
                   password: {}
                 Log in at /staff.html and change this password.
                ==============================================================""", what, username, password);
    }

    private static String randomPassword() {
        SecureRandom random = new SecureRandom();
        StringBuilder password = new StringBuilder();
        for (int i = 0; i < 12; i++) {
            password.append(PASSWORD_ALPHABET.charAt(random.nextInt(PASSWORD_ALPHABET.length())));
        }
        return password.toString();
    }
}
