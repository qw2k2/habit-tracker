package ru.study.habits.web;

import java.time.Clock;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.Callable;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import reactor.core.publisher.Mono;
import reactor.core.scheduler.Schedulers;
import ru.study.habits.domain.Habit;
import ru.study.habits.domain.HabitDetails;
import ru.study.habits.service.HabitService;

@RestController
@RequestMapping("/api/habits")
public class HabitController {
  private final HabitService service;
  private final Clock clock;

  public HabitController(HabitService service, Clock clock) {
    this.service = service;
    this.clock = clock;
  }

  public record Overview(LocalDate today, List<Habit> habits) {}

  public record Form(String name, String category, int weeklyTarget, List<String> tags) {
    HabitDetails details() {
      return new HabitDetails(name, category, weeklyTarget, tags == null ? List.of() : tags);
    }
  }

  @GetMapping
  public Mono<Overview> list() {
    return jdbc(() -> new Overview(LocalDate.now(clock), service.findAll()));
  }

  @PostMapping
  @ResponseStatus(HttpStatus.CREATED)
  public Mono<Habit> create(@RequestBody Form form) {
    return jdbc(() -> service.create(form.details()));
  }

  @PutMapping("/{id}")
  public Mono<Habit> edit(@PathVariable UUID id, @RequestBody Form form) {
    return jdbc(() -> service.update(id, form.details()));
  }

  @DeleteMapping("/{id}")
  @ResponseStatus(HttpStatus.NO_CONTENT)
  public Mono<Void> delete(@PathVariable UUID id) {
    return jdbc(
        () -> {
          service.delete(id);
          return null;
        });
  }

  @PutMapping("/{id}/days/{date}")
  public Mono<Habit> mark(
      @PathVariable UUID id, @PathVariable LocalDate date, @RequestParam boolean completed) {
    return jdbc(() -> service.setCompleted(id, date, completed));
  }

  private static <T> Mono<T> jdbc(Callable<T> action) {
    return Mono.fromCallable(action).subscribeOn(Schedulers.boundedElastic());
  }
}
