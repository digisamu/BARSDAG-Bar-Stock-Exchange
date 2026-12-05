package org.digitalducks.barsdag.order;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Index;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import org.digitalducks.barsdag.drink.Drink;

import java.math.BigDecimal;
import java.time.LocalDateTime;

/** One line of an order: a drink, how many, and the price it was actually sold at. */
@Entity
@Table(name = "sales", indexes = @Index(name = "idx_sales_sold_at", columnList = "sold_at"))
public class Sale {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "order_id", nullable = false)
    private Order order;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "drink_id", nullable = false)
    private Drink drink;

    /** The drink's name at the time of sale, so renaming a drink does not rewrite old receipts. */
    @Column(name = "drink_name", nullable = false, length = Drink.MAX_NAME_LENGTH)
    private String drinkName;

    @Column(nullable = false)
    private int quantity;

    @Column(name = "unit_price", nullable = false, precision = 10, scale = 2)
    private BigDecimal unitPrice;

    @Column(name = "line_total", nullable = false, precision = 12, scale = 2)
    private BigDecimal lineTotal;

    @Column(name = "sold_at", nullable = false)
    private LocalDateTime soldAt;

    protected Sale() {
        // for JPA
    }

    public Sale(Drink drink, int quantity, BigDecimal unitPrice, LocalDateTime soldAt) {
        this.drink = drink;
        this.drinkName = drink.getName();
        this.quantity = quantity;
        this.unitPrice = unitPrice;
        this.lineTotal = unitPrice.multiply(BigDecimal.valueOf(quantity));
        this.soldAt = soldAt;
    }

    void setOrder(Order order) {
        this.order = order;
    }

    public Long getId() {
        return id;
    }

    public Order getOrder() {
        return order;
    }

    public Drink getDrink() {
        return drink;
    }

    public String getDrinkName() {
        return drinkName;
    }

    public int getQuantity() {
        return quantity;
    }

    public BigDecimal getUnitPrice() {
        return unitPrice;
    }

    public BigDecimal getLineTotal() {
        return lineTotal;
    }

    public LocalDateTime getSoldAt() {
        return soldAt;
    }
}
