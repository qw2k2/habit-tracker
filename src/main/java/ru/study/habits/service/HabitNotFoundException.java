package ru.study.habits.service;

public final class HabitNotFoundException extends IllegalArgumentException {
  private static final long serialVersionUID = 1L;

  public HabitNotFoundException() {
    super("Привычка не найдена.");
  }
}
