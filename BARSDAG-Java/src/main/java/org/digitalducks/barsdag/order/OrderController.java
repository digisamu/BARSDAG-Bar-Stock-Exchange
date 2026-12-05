package org.digitalducks.barsdag.order;

import jakarta.validation.Valid;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import java.time.LocalDate;
import java.util.List;

/** Orders are for staff and admins; voiding orders and sales reports are admin only (see SecurityConfig). */
@RestController
public class OrderController {

    private final OrderService orderService;

    public OrderController(OrderService orderService) {
        this.orderService = orderService;
    }

    @GetMapping("/api/orders")
    public List<OrderResponse> latest(@RequestParam(defaultValue = "50") int limit) {
        return orderService.latest(limit);
    }

    @GetMapping("/api/orders/{id}")
    public OrderResponse get(@PathVariable Long id) {
        return orderService.get(id);
    }

    @PostMapping("/api/orders")
    @ResponseStatus(HttpStatus.CREATED)
    public OrderResponse place(@Valid @RequestBody PlaceOrderRequest request, Authentication authentication) {
        return orderService.place(request, authentication.getName());
    }

    /** Voids the order (it stays on record). Returns the voided order. */
    @DeleteMapping("/api/orders/{id}")
    public OrderResponse voidOrder(@PathVariable Long id, Authentication authentication) {
        return orderService.voidOrder(id, authentication.getName());
    }

    /** Totals for one business day (default: today). */
    @GetMapping("/api/sales/summary")
    public SalesSummary summary(
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate day) {
        return orderService.summary(day);
    }
}
