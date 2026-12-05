package org.digitalducks.barsdag.order;

import jakarta.persistence.CascadeType;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.OneToMany;
import jakarta.persistence.OrderBy;
import jakarta.persistence.Table;
import jakarta.persistence.UniqueConstraint;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;

/** One ticket at the bar: one or more drinks sold together, at the prices of that moment. */
@Entity
@Table(name = "orders",
        uniqueConstraints = @UniqueConstraint(columnNames = {"business_date", "order_number"}))
public class Order {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    /** Counts up from 1 every business day, so it can be called out at the bar ("number 7!"). */
    @Column(name = "order_number", nullable = false)
    private int number;

    @Column(name = "business_date", nullable = false)
    private LocalDate businessDate;

    @Column(name = "created_at", nullable = false)
    private LocalDateTime createdAt;

    /** Username of the staff member who placed it (kept as text so deleting an account keeps the history). */
    @Column(name = "created_by", nullable = false, length = 50)
    private String createdBy;

    @Column(length = PlaceOrderRequest.MAX_NOTE_LENGTH)
    private String note;

    @Column(nullable = false, precision = 12, scale = 2)
    private BigDecimal total = BigDecimal.ZERO;

    /** Set when an admin voids the order. Voided orders stay on record but do not count as sales. */
    @Column(name = "voided_at")
    private LocalDateTime voidedAt;

    @Column(name = "voided_by", length = 50)
    private String voidedBy;

    @OneToMany(mappedBy = "order", cascade = CascadeType.ALL, orphanRemoval = true)
    @OrderBy("id")
    private List<Sale> sales = new ArrayList<>();

    protected Order() {
        // for JPA
    }

    public Order(int number, LocalDate businessDate, LocalDateTime createdAt, String createdBy, String note) {
        this.number = number;
        this.businessDate = businessDate;
        this.createdAt = createdAt;
        this.createdBy = createdBy;
        this.note = note;
    }

    public void addSale(Sale sale) {
        sale.setOrder(this);
        sales.add(sale);
        total = total.add(sale.getLineTotal());
    }

    public void markVoided(LocalDateTime at, String by) {
        this.voidedAt = at;
        this.voidedBy = by;
    }

    public boolean isVoided() {
        return voidedAt != null;
    }

    public LocalDateTime getVoidedAt() {
        return voidedAt;
    }

    public String getVoidedBy() {
        return voidedBy;
    }

    public Long getId() {
        return id;
    }

    public int getNumber() {
        return number;
    }

    public LocalDate getBusinessDate() {
        return businessDate;
    }

    public LocalDateTime getCreatedAt() {
        return createdAt;
    }

    public String getCreatedBy() {
        return createdBy;
    }

    public String getNote() {
        return note;
    }

    public BigDecimal getTotal() {
        return total;
    }

    public List<Sale> getSales() {
        return Collections.unmodifiableList(sales);
    }
}
