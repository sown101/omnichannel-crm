package com.crm.facebook.controller;

import lombok.Data;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.reactive.function.client.WebClient;
import java.util.Map;
import java.util.UUID;

@SpringBootApplication
public class FacebookConnectorApplication {
    public static void main(String[] args) {
        SpringApplication.run(FacebookConnectorApplication.class, args);
    }
}