package ru.study.habits;

import java.io.PrintWriter;
import java.nio.charset.StandardCharsets;
import java.time.Clock;
import java.util.Scanner;
import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.context.annotation.Bean;
import ru.study.habits.repository.jdbc.Connections;
import ru.study.habits.repository.jdbc.Database;
import ru.study.habits.repository.jdbc.JdbcHabitRepository;
import ru.study.habits.service.DefaultHabitService;
import ru.study.habits.service.HabitService;
import ru.study.habits.ui.Console;
import ru.study.habits.ui.ConsoleApplication;

@SpringBootApplication
public class Main {
  public static void main(String[] args) {
    if (args.length == 1 && args[0].equals("--console")) {
      try (Scanner input = new Scanner(System.in, StandardCharsets.UTF_8)) {
        Console console =
            new Console(input, new PrintWriter(System.out, true, StandardCharsets.UTF_8));
        new ConsoleApplication(habitService(Clock.systemDefaultZone()), console).run();
      }
      return;
    }
    SpringApplication.run(Main.class, args);
  }

  @Bean
  Clock clock() {
    return Clock.systemDefaultZone();
  }

  @Bean
  static HabitService habitService(Clock clock) {
    Connections connections = Database.fromEnvironment();
    Database.initialize(connections);
    return new DefaultHabitService(new JdbcHabitRepository(connections), clock);
  }
}
