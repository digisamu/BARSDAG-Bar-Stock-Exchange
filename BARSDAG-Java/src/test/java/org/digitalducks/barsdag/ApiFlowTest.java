package org.digitalducks.barsdag;

import com.jayway.jsonpath.JsonPath;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;

import static org.hamcrest.Matchers.hasItem;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.options;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/** Runs the app end to end over HTTP on an in-memory database, the way the web app uses it. */
@SpringBootTest(properties = {
        "barsdag.data-dir=target/test-data",
        "spring.datasource.url=jdbc:h2:mem:barsdag-test;DB_CLOSE_DELAY=-1",
        "barsdag.admin.username=boss",
        "barsdag.admin.password=boss-password",
        "barsdag.pricing.adjust-interval=1h",
        "barsdag.cors.allowed-origins=http://board.local:3000"
})
@AutoConfigureMockMvc
class ApiFlowTest {

    @Autowired
    private MockMvc mvc;

    @Test
    void aShiftAtTheBar() throws Exception {
        String admin = login("boss", "boss-password");

        long lager = id(mvc.perform(as(admin, post("/api/drinks"))
                        .content("{\"name\":\"Lager\",\"description\":\"0.5 l\",\"basePrice\":4.00}"))
                .andExpect(status().isCreated())
                .andReturn().getResponse().getContentAsString());
        long cola = id(mvc.perform(as(admin, post("/api/drinks"))
                        .content("{\"name\":\"Cola\",\"basePrice\":2.00}"))
                .andExpect(status().isCreated())
                .andReturn().getResponse().getContentAsString());

        mvc.perform(as(admin, post("/api/users"))
                        .content("{\"username\":\"anna\",\"password\":\"anna-password\",\"role\":\"STAFF\"}"))
                .andExpect(status().isCreated());
        String staff = login("anna", "anna-password");

        // Staff can sell but not change the menu; strangers can do neither.
        mvc.perform(as(staff, post("/api/drinks")).content("{\"name\":\"Free beer\",\"basePrice\":0.01}"))
                .andExpect(status().isForbidden());
        mvc.perform(post("/api/orders").contentType(MediaType.APPLICATION_JSON)
                        .content("{\"items\":[{\"drinkId\":" + lager + ",\"quantity\":1}]}"))
                .andExpect(status().isUnauthorized());

        // 2 lagers at 4.00, then the cola at its price after the lager sale: 2.00 * 0.98^2 = 1.92
        mvc.perform(as(staff, post("/api/orders")).content("""
                        {"note":"table 4","items":[
                          {"drinkId":%d,"quantity":2},
                          {"drinkId":%d,"quantity":1}]}""".formatted(lager, cola)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.number").value("001"))
                .andExpect(jsonPath("$.createdBy").value("anna"))
                .andExpect(jsonPath("$.items[0].unitPrice").value(4.00))
                .andExpect(jsonPath("$.items[1].unitPrice").value(1.92))
                .andExpect(jsonPath("$.total").value(9.92));

        // The public board shows the new prices: lager 4.00 -> 4.16 -> 4.08, cola 1.92 -> 1.96
        mvc.perform(get("/api/drinks/" + lager))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.currentPrice").value(4.08));
        mvc.perform(get("/api/drinks/" + cola))
                .andExpect(jsonPath("$.currentPrice").value(1.96));

        // Quick sale of one drink
        String quickSale = mvc.perform(as(staff, post("/api/drinks/" + cola + "/sell?quantity=1")))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.number").value("002"))
                .andExpect(jsonPath("$.total").value(1.96))
                .andReturn().getResponse().getContentAsString();

        mvc.perform(as(admin, get("/api/sales/summary")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.orders").value(2))
                .andExpect(jsonPath("$.unitsSold").value(4))
                .andExpect(jsonPath("$.revenue").value(11.88));
        mvc.perform(as(staff, get("/api/sales/summary"))).andExpect(status().isForbidden());
        mvc.perform(as(staff, get("/api/backups"))).andExpect(status().isForbidden());
        // This test runs on an in-memory database, which has no files to back up
        mvc.perform(as(admin, post("/api/backups"))).andExpect(status().isConflict());

        // Only an admin can void an order; it stays on record but leaves the revenue
        mvc.perform(as(staff, delete("/api/orders/" + id(quickSale)))).andExpect(status().isForbidden());
        mvc.perform(as(admin, delete("/api/orders/" + id(quickSale))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.voided").value(true))
                .andExpect(jsonPath("$.voidedBy").value("boss"));
        mvc.perform(as(admin, delete("/api/orders/" + id(quickSale)))).andExpect(status().isConflict());
        mvc.perform(as(staff, get("/api/orders/" + id(quickSale)))).andExpect(jsonPath("$.voided").value(true));
        mvc.perform(as(admin, get("/api/sales/summary")))
                .andExpect(jsonPath("$.orders").value(1))
                .andExpect(jsonPath("$.unitsSold").value(3))
                .andExpect(jsonPath("$.revenue").value(9.92))
                .andExpect(jsonPath("$.voidedOrders").value(1))
                .andExpect(jsonPath("$.voidedTotal").value(1.96));

        // Archiving takes a drink off the board but keeps it for the admin
        mvc.perform(as(admin, delete("/api/drinks/" + cola))).andExpect(status().isNoContent());
        mvc.perform(get("/api/drinks")).andExpect(jsonPath("$[*].name").value(org.hamcrest.Matchers.not(hasItem("Cola"))));
        mvc.perform(as(admin, get("/api/drinks/archived"))).andExpect(jsonPath("$[*].name").value(hasItem("Cola")));
        mvc.perform(get("/api/drinks/archived")).andExpect(status().isUnauthorized());
        mvc.perform(as(staff, post("/api/orders")).content("{\"items\":[{\"drinkId\":" + cola + ",\"quantity\":1}]}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.detail").value("Drink " + cola + " is not on the menu."));

        // A disabled account is locked out at once, even with a token it already has
        long annaId = JsonPath.<Integer>read(mvc.perform(as(staff, get("/api/auth/me")))
                .andReturn().getResponse().getContentAsString(), "$.id");
        mvc.perform(as(admin, put("/api/users/" + annaId)).content("{\"enabled\":false}")).andExpect(status().isOk());
        mvc.perform(as(staff, get("/api/orders"))).andExpect(status().isUnauthorized());
    }

    @Test
    void wrongPasswordIsRejected() throws Exception {
        mvc.perform(post("/api/auth/login").contentType(MediaType.APPLICATION_JSON)
                        .content("{\"username\":\"boss\",\"password\":\"nope\"}"))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.detail").value("Invalid username or password."));
    }

    @Test
    void passwordGuessingIsSlowedDown() throws Exception {
        for (int attempt = 1; attempt <= 5; attempt++) {
            mvc.perform(loginFrom("10.0.0.66", "boss", "guess-" + attempt)).andExpect(status().isUnauthorized());
        }
        // Locked for this device, even with the right password...
        mvc.perform(loginFrom("10.0.0.66", "boss", "boss-password"))
                .andExpect(status().isTooManyRequests())
                .andExpect(header().exists(HttpHeaders.RETRY_AFTER));
        // ...while the bar's own devices can still log in.
        mvc.perform(loginFrom("10.0.0.10", "boss", "boss-password")).andExpect(status().isOk());
    }

    @Test
    void invalidOrdersAreRejectedWithAReason() throws Exception {
        String admin = login("boss", "boss-password");
        mvc.perform(as(admin, post("/api/orders")).content("{\"items\":[{\"drinkId\":1,\"quantity\":0}]}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.detail").value("items[0].quantity: must be greater than or equal to 1"));
        mvc.perform(as(admin, post("/api/drinks/1/sell?quantity=500")))
                .andExpect(status().isBadRequest());
    }

    @Test
    void theLastAdminCannotLockThemselvesOut() throws Exception {
        String admin = login("boss", "boss-password");
        long self = JsonPath.<Integer>read(mvc.perform(as(admin, get("/api/auth/me")))
                .andReturn().getResponse().getContentAsString(), "$.id");

        mvc.perform(as(admin, put("/api/users/" + self)).content("{\"enabled\":false}"))
                .andExpect(status().isBadRequest());
        mvc.perform(as(admin, delete("/api/users/" + self)))
                .andExpect(status().isBadRequest());
    }

    @Test
    void onlyListedWebsitesMayCallTheApiFromABrowser() throws Exception {
        mvc.perform(options("/api/orders")
                        .header(HttpHeaders.ORIGIN, "http://board.local:3000")
                        .header(HttpHeaders.ACCESS_CONTROL_REQUEST_METHOD, "POST")
                        .header(HttpHeaders.ACCESS_CONTROL_REQUEST_HEADERS, "authorization,content-type"))
                .andExpect(status().isOk())
                .andExpect(header().string(HttpHeaders.ACCESS_CONTROL_ALLOW_ORIGIN, "http://board.local:3000"));
        mvc.perform(options("/api/orders")
                        .header(HttpHeaders.ORIGIN, "http://elsewhere.example")
                        .header(HttpHeaders.ACCESS_CONTROL_REQUEST_METHOD, "POST"))
                .andExpect(status().isForbidden());
    }

    @Test
    void theHealthCheckIsPublicAndSaysNothingElse() throws Exception {
        mvc.perform(get("/actuator/health"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("UP"))
                .andExpect(jsonPath("$.components").doesNotExist());
        mvc.perform(get("/actuator/env")).andExpect(status().isUnauthorized());
    }

    @Test
    void thereIsNoPublicSignUp() throws Exception {
        mvc.perform(post("/api/users").contentType(MediaType.APPLICATION_JSON)
                        .content("{\"username\":\"mallory\",\"password\":\"mallory-pw\",\"role\":\"ADMIN\"}"))
                .andExpect(status().isUnauthorized());
    }

    private String login(String username, String password) throws Exception {
        String body = mvc.perform(post("/api/auth/login").contentType(MediaType.APPLICATION_JSON)
                        .content("{\"username\":\"%s\",\"password\":\"%s\"}".formatted(username, password)))
                .andExpect(status().isOk())
                .andReturn().getResponse().getContentAsString();
        return JsonPath.read(body, "$.token");
    }

    private static MockHttpServletRequestBuilder loginFrom(String address, String username, String password) {
        return post("/api/auth/login").contentType(MediaType.APPLICATION_JSON)
                .content("{\"username\":\"%s\",\"password\":\"%s\"}".formatted(username, password))
                .with(request -> {
                    request.setRemoteAddr(address);
                    return request;
                });
    }

    private static MockHttpServletRequestBuilder as(String token, MockHttpServletRequestBuilder request) {
        return request.header(HttpHeaders.AUTHORIZATION, "Bearer " + token).contentType(MediaType.APPLICATION_JSON);
    }

    private static long id(String json) {
        return JsonPath.<Integer>read(json, "$.id");
    }
}
