package org.digitalducks.barsdag.order;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;

public interface SaleRepository extends JpaRepository<Sale, Long> {

    @Query("""
            select new org.digitalducks.barsdag.order.DrinkVolume(s.drink.id, sum(s.quantity))
            from Sale s
            where s.soldAt >= :since
            group by s.drink.id""")
    List<DrinkVolume> unitsSoldPerDrinkSince(LocalDateTime since);

    @Query("""
            select new org.digitalducks.barsdag.order.DrinkSales(d.id, d.name, sum(s.quantity), sum(s.lineTotal))
            from Sale s join s.drink d
            where s.order.businessDate = :day
            group by d.id, d.name
            order by sum(s.lineTotal) desc, d.name""")
    List<DrinkSales> salesPerDrinkOn(LocalDate day);
}
