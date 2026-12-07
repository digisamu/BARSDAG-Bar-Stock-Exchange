package org.digitalducks.barsdag.order;

import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;

public interface OrderRepository extends JpaRepository<Order, Long> {

    List<Order> findAllByOrderByIdDesc(Pageable page);

    boolean existsByCreatedAtAfter(LocalDateTime moment);

    @Query("""
            select new org.digitalducks.barsdag.order.OrderMoment(o.createdAt, o.total)
            from Order o
            where o.businessDate = :day and o.voidedAt is null""")
    List<OrderMoment> momentsOn(LocalDate day);

    /** Includes voided orders, so a number is never handed out twice on the same day. */
    @Query("select coalesce(max(o.number), 0) from Order o where o.businessDate = :day")
    int lastNumberOn(LocalDate day);

    @Query("""
            select new org.digitalducks.barsdag.order.OrderTotals(count(o), sum(o.total))
            from Order o
            where o.businessDate = :day and o.voidedAt is null""")
    OrderTotals totalsOn(LocalDate day);

    @Query("""
            select new org.digitalducks.barsdag.order.OrderTotals(count(o), sum(o.total))
            from Order o
            where o.businessDate = :day and o.voidedAt is not null""")
    OrderTotals voidedTotalsOn(LocalDate day);
}
