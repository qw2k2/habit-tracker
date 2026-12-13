package ru.study.habits.web;

import com.fasterxml.jackson.databind.SerializationFeature;
import com.fasterxml.jackson.databind.json.JsonMapper;
import java.time.Clock;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.List;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.http.codec.json.Jackson2JsonEncoder;
import org.springframework.test.web.reactive.server.WebTestClient;
import ru.study.habits.domain.HabitDetails;
import ru.study.habits.repository.InMemoryHabitRepository;
import ru.study.habits.service.DefaultHabitService;

class HabitControllerTest {
  private final Clock clock = Clock.fixed(Instant.parse("2026-03-08T12:00:00Z"), ZoneOffset.UTC);
  private final DefaultHabitService service =
      new DefaultHabitService(new InMemoryHabitRepository(), clock);
  private final WebTestClient client =
      WebTestClient.bindToController(new HabitController(service, clock))
          .controllerAdvice(new ApiErrors())
          .httpMessageCodecs(
              codecs ->
                  codecs
                      .defaultCodecs()
                      .jackson2JsonEncoder(
                          new Jackson2JsonEncoder(
                              JsonMapper.builder()
                                  .findAndAddModules()
                                  .disable(SerializationFeature.WRITE_DATES_AS_TIMESTAMPS)
                                  .build())))
          .build();
  private final HabitDetails reading = new HabitDetails("Чтение", "Отдых", 3, List.of("вечер"));

  @Test
  void changesSurviveEditingAndDeletion() {
    client
        .post()
        .uri("/api/habits")
        .bodyValue(reading)
        .exchange()
        .expectStatus()
        .isCreated()
        .expectBody()
        .jsonPath("$.id")
        .isNotEmpty();
    String path = "/api/habits/" + service.findAll().get(0).getId();
    client.put().uri(path + "/days/2026-03-08?completed=true").exchange().expectStatus().isOk();
    client
        .put()
        .uri(path)
        .bodyValue(new HabitDetails("Книга", "Отдых", 4, List.of()))
        .exchange()
        .expectStatus()
        .isOk();
    client
        .get()
        .uri("/api/habits")
        .exchange()
        .expectStatus()
        .isOk()
        .expectBody()
        .jsonPath("$.today")
        .isEqualTo("2026-03-08")
        .jsonPath("$.habits[0].details.name")
        .isEqualTo("Книга")
        .jsonPath("$.habits[0].completions[0]")
        .isEqualTo("2026-03-08");
    client
        .put()
        .uri(path + "/days/2026-03-08?completed=false")
        .exchange()
        .expectStatus()
        .isOk()
        .expectBody()
        .jsonPath("$.completions")
        .isEmpty();
    client.delete().uri(path).exchange().expectStatus().isNoContent();
    client.delete().uri(path).exchange().expectStatus().isNotFound();
  }

  @Test
  void rejectsInvalidInput() {
    UUID id = service.create(reading).getId();
    client
        .post()
        .uri("/api/habits")
        .bodyValue(reading)
        .exchange()
        .expectStatus()
        .isBadRequest()
        .expectBody()
        .jsonPath("$.message")
        .isEqualTo("Такая привычка уже есть в этой категории.");
    client
        .put()
        .uri("/api/habits/" + id + "/days/2026-03-09?completed=true")
        .exchange()
        .expectStatus()
        .isBadRequest();
    client.delete().uri("/api/habits/bad-id").exchange().expectStatus().isBadRequest();
    client
        .post()
        .uri("/api/habits")
        .bodyValue(new HabitController.Form("Зал", "Спорт", 8, List.of()))
        .exchange()
        .expectStatus()
        .isBadRequest();
    client
        .get()
        .uri("/api/habits")
        .exchange()
        .expectBody()
        .jsonPath("$.habits[0].completions")
        .isEmpty();
  }
}
