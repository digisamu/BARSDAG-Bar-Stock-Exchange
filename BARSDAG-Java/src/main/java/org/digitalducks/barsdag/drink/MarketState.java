package org.digitalducks.barsdag.drink;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

import java.time.LocalDate;
import java.time.LocalDateTime;

/** The one row that remembers when the business day was last closed. */
@Entity
@Table(name = "market_state")
public class MarketState {

    static final long ID = 1L;

    @Id
    private Long id = ID;

    /** The business day the last close was for. */
    @Column(name = "last_closed_day")
    private LocalDate lastClosedDay;

    @Column(name = "last_closed_at")
    private LocalDateTime lastClosedAt;

    /** Who closed it: a username, {@value DayCloseService#AUTOMATIC}, or null when only the starting point was set. */
    @Column(name = "last_closed_by", length = 50)
    private String lastClosedBy;

    public LocalDate getLastClosedDay() {
        return lastClosedDay;
    }

    public LocalDateTime getLastClosedAt() {
        return lastClosedAt;
    }

    public String getLastClosedBy() {
        return lastClosedBy;
    }

    void record(LocalDate day, LocalDateTime at, String by) {
        this.lastClosedDay = day;
        this.lastClosedAt = at;
        this.lastClosedBy = by;
    }
}
