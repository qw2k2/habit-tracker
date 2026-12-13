package ru.study.habits.web;

import java.util.Map;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.server.ServerWebInputException;
import ru.study.habits.repository.jdbc.StorageException;
import ru.study.habits.service.HabitNotFoundException;

@RestControllerAdvice
public class ApiErrors {
  @ExceptionHandler(HabitNotFoundException.class)
  @ResponseStatus(HttpStatus.NOT_FOUND)
  public Map<String, String> missing(HabitNotFoundException error) {
    return Map.of("message", error.getMessage());
  }

  @ExceptionHandler(IllegalArgumentException.class)
  @ResponseStatus(HttpStatus.BAD_REQUEST)
  public Map<String, String> invalid(IllegalArgumentException error) {
    return Map.of("message", error.getMessage());
  }

  @ExceptionHandler(ServerWebInputException.class)
  @ResponseStatus(HttpStatus.BAD_REQUEST)
  public Map<String, String> malformed() {
    return Map.of("message", "Проверьте формат данных.");
  }

  @ExceptionHandler(StorageException.class)
  @ResponseStatus(HttpStatus.SERVICE_UNAVAILABLE)
  public Map<String, String> unavailable(StorageException error) {
    return Map.of("message", error.getMessage());
  }
}
