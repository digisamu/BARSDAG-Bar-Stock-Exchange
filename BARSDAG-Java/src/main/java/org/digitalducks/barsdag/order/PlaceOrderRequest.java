package org.digitalducks.barsdag.order;

import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.util.List;

/**
 * @param note  optional free text, e.g. a table number or a name
 * @param items the drinks; the same drink may appear more than once and is then added up
 */
public record PlaceOrderRequest(
        @Size(max = MAX_NOTE_LENGTH) String note,
        @NotEmpty @Size(max = 50) List<@Valid @NotNull Item> items) {

    public static final int MAX_QUANTITY = 99;
    public static final int MAX_NOTE_LENGTH = 200;

    public record Item(
            @NotNull Long drinkId,
            @NotNull @Min(1) @Max(MAX_QUANTITY) Integer quantity) {
    }
}
