package org.digitalducks.barsdag.order;

import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

import java.time.LocalDate;
import java.util.List;

public interface OrderRepository extends JpaRepository<Order, Long> {

    List<Order> findAllByOrderByIdDesc(Pageable page);

    @Query("select coalesce(max(o.number), 0) from Order o where o.businessDate = :day")
    int lastNumberOn(LocalDate day);

    long countByBusinessDate(LocalDate day);
}
