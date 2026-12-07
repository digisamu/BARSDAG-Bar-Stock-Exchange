package org.digitalducks.barsdag.drink;

import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import org.digitalducks.barsdag.day.DayCloseService;
import org.digitalducks.barsdag.order.OrderResponse;
import org.digitalducks.barsdag.order.OrderService;
import org.digitalducks.barsdag.order.PlaceOrderRequest;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

/** The menu and its prices. Reading is public (the price board); changing it is admin only. */
@RestController
@RequestMapping("/api/drinks")
public class DrinkController {

    private final DrinkService drinkService;
    private final OrderService orderService;
    private final DayCloseService dayClose;

    public DrinkController(DrinkService drinkService, OrderService orderService, DayCloseService dayClose) {
        this.drinkService = drinkService;
        this.orderService = orderService;
        this.dayClose = dayClose;
    }

    @GetMapping
    public List<DrinkResponse> menu() {
        return drinkService.menu();
    }

    @GetMapping("/archived")
    public List<DrinkResponse> archived() {
        return drinkService.archived();
    }

    @GetMapping("/{id}")
    public DrinkResponse get(@PathVariable Long id) {
        return drinkService.get(id);
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public DrinkResponse create(@Valid @RequestBody DrinkRequest request) {
        return drinkService.create(request);
    }

    @PutMapping("/{id}")
    public DrinkResponse update(@PathVariable Long id, @Valid @RequestBody DrinkRequest request) {
        return drinkService.update(id, request);
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void archive(@PathVariable Long id) {
        drinkService.archive(id);
    }

    /** Quick sale of a single drink; the same as placing an order with one line. */
    @PostMapping("/{id}/sell")
    @ResponseStatus(HttpStatus.CREATED)
    public OrderResponse sell(@PathVariable Long id,
                              @RequestParam(defaultValue = "1") @Min(1) @Max(PlaceOrderRequest.MAX_QUANTITY) int quantity,
                              Authentication authentication) {
        PlaceOrderRequest order = new PlaceOrderRequest(null, List.of(new PlaceOrderRequest.Item(id, quantity)));
        return orderService.place(order, authentication.getName());
    }

    @PostMapping("/close-day")
    public List<DrinkResponse> closeDay(Authentication authentication) {
        return dayClose.closeNow(authentication.getName());
    }
}
