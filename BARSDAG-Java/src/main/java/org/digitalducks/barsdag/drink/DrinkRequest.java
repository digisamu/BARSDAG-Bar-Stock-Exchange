package org.digitalducks.barsdag.drink;

import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Digits;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.math.BigDecimal;

/**
 * Create or edit a drink. {@code active} is only used when editing: set it to true to put an
 * archived drink back on the menu.
 */
public record DrinkRequest(
        @NotBlank @Size(max = Drink.MAX_NAME_LENGTH) String name,
        @Size(max = Drink.MAX_DESCRIPTION_LENGTH) String description,
        @NotNull @DecimalMin("0.01") @Digits(integer = 8, fraction = 2) BigDecimal basePrice,
        Boolean active) {
}
