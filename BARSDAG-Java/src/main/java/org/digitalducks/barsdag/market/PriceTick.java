package org.digitalducks.barsdag.market;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

import java.math.BigDecimal;
import java.time.LocalDateTime;

/** A drink's new price at the moment it changed. The price charts are drawn from these. */
@Entity
@Table(name = "price_ticks")
public class PriceTick {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "drink_id", nullable = false)
    private Long drinkId;

    @Column(nullable = false, precision = 10, scale = 2)
    private BigDecimal price;

    @Column(name = "recorded_at", nullable = false)
    private LocalDateTime recordedAt;

    protected PriceTick() {
        // for JPA
    }

    PriceTick(Long drinkId, BigDecimal price, LocalDateTime recordedAt) {
        this.drinkId = drinkId;
        this.price = price;
        this.recordedAt = recordedAt;
    }

    public Long getId() {
        return id;
    }

    public Long getDrinkId() {
        return drinkId;
    }

    public BigDecimal getPrice() {
        return price;
    }

    public LocalDateTime getRecordedAt() {
        return recordedAt;
    }
}
