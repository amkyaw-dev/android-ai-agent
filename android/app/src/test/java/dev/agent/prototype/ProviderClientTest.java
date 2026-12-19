package dev.agent.prototype;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertTrue;

import org.json.JSONObject;
import org.junit.Test;

import java.io.BufferedReader;
import java.io.InputStreamReader;
import java.io.OutputStream;
import java.net.InetAddress;
import java.net.ServerSocket;
import java.net.Socket;
import java.nio.charset.StandardCharsets;

public class ProviderClientTest {
  @Test
  public void openAiPlanParsesRealToolCallsAndConfirm() throws Exception {
    ServerSocket server = new ServerSocket(0, 1, InetAddress.getByName("127.0.0.1"));
    Thread responder = new Thread(() -> {
      try (Socket socket = server.accept()) {
        BufferedReader reader = new BufferedReader(
            new InputStreamReader(socket.getInputStream(), StandardCharsets.UTF_8));
        String line;
        while ((line = reader.readLine()) != null && !line.isEmpty()) {
          // consume request headers; the body is not needed for this fixture
        }
        String body = "{\"choices\":[{\"message\":{\"content\":\"Done.\",\"tool_calls\":["
            + "{\"function\":{\"name\":\"open_app\",\"arguments\":\"{\\\"app\\\":\\\"Telegram\\\"}\"}},"
            + "{\"function\":{\"name\":\"click_by_text\",\"arguments\":\"{\\\"text\\\":\\\"Send\\\"}\"}}"
            + "]}}]}";
        byte[] bytes = body.getBytes(StandardCharsets.UTF_8);
        String headers = "HTTP/1.1 200 OK\r\nContent-Type: application/json\r\n"
            + "Content-Length: " + bytes.length + "\r\nConnection: close\r\n\r\n";
        OutputStream out = socket.getOutputStream();
        out.write(headers.getBytes(StandardCharsets.UTF_8));
        out.write(bytes);
        out.flush();
      } catch (Exception ignored) {
      }
    });
    responder.start();

    try {
      JSONObject provider = new JSONObject()
          .put("kind", "openai")
          .put("baseUrl", "http://127.0.0.1:" + server.getLocalPort())
          .put("model", "test-model");
      JSONObject result = new ProviderClient().plan(provider, "sk-test", "open Telegram and send", "[]");

      assertTrue(result.getBoolean("ok"));
      assertEquals("Telegram", result.getString("app"));
      assertEquals(2, result.getJSONArray("steps").length());
      assertEquals("open_app", result.getJSONArray("steps").getJSONObject(0).getString("tool"));
      assertEquals("Send \"Send\"?", result.getJSONArray("steps").getJSONObject(1).getString("confirm"));
      assertEquals("Done.", result.getString("final"));
    } finally {
      server.close();
      responder.join(1000);
    }
  }

  @Test
  public void replicatePlanParsesJsonOutput() throws Exception {
    ServerSocket server = new ServerSocket(0, 1, InetAddress.getByName("127.0.0.1"));
    Thread responder = new Thread(() -> {
      try (Socket socket = server.accept()) {
        BufferedReader reader = new BufferedReader(
            new InputStreamReader(socket.getInputStream(), StandardCharsets.UTF_8));
        String line;
        while ((line = reader.readLine()) != null && !line.isEmpty()) {
          // consume request headers
        }
        String plan = "{\"calls\":[{\"name\":\"open_app\",\"args\":{\"app\":\"Clock\"}}],\"final\":\"Opened.\"}";
        String body = "{\"output\":[" + JSONObject.quote(plan) + "]}";
        byte[] bytes = body.getBytes(StandardCharsets.UTF_8);
        String headers = "HTTP/1.1 200 OK\r\nContent-Type: application/json\r\n"
            + "Content-Length: " + bytes.length + "\r\nConnection: close\r\n\r\n";
        OutputStream out = socket.getOutputStream();
        out.write(headers.getBytes(StandardCharsets.UTF_8));
        out.write(bytes);
        out.flush();
      } catch (Exception ignored) {
      }
    });
    responder.start();

    try {
      JSONObject provider = new JSONObject()
          .put("kind", "replicate")
          .put("baseUrl", "http://127.0.0.1:" + server.getLocalPort())
          .put("model", "meta/meta-llama-3-70b-instruct");
      JSONObject result = new ProviderClient().plan(provider, "r8_test", "open clock", "[]");

      assertTrue(result.getBoolean("ok"));
      assertEquals("Clock", result.getString("app"));
      assertEquals(1, result.getJSONArray("steps").length());
      assertEquals("Opened.", result.getString("final"));
    } finally {
      server.close();
      responder.join(1000);
    }
  }

  @Test
  public void pollinationsPlanParsesJsonWithoutKey() throws Exception {
    ServerSocket server = new ServerSocket(0, 1, InetAddress.getByName("127.0.0.1"));
    Thread responder = new Thread(() -> {
      try (Socket socket = server.accept()) {
        BufferedReader reader = new BufferedReader(
            new InputStreamReader(socket.getInputStream(), StandardCharsets.UTF_8));
        String line;
        while ((line = reader.readLine()) != null && !line.isEmpty()) {
          // consume request headers
        }
        String plan = "{\"calls\":[{\"name\":\"set_timer\",\"args\":{\"minutes\":5}}],\"final\":\"Timer set.\"}";
        String body = "{\"choices\":[{\"message\":{\"role\":\"assistant\",\"content\":" + JSONObject.quote(plan) + "}}]}";
        byte[] bytes = body.getBytes(StandardCharsets.UTF_8);
        String headers = "HTTP/1.1 200 OK\r\nContent-Type: application/json\r\n"
            + "Content-Length: " + bytes.length + "\r\nConnection: close\r\n\r\n";
        OutputStream out = socket.getOutputStream();
        out.write(headers.getBytes(StandardCharsets.UTF_8));
        out.write(bytes);
        out.flush();
      } catch (Exception ignored) {
      }
    });
    responder.start();

    try {
      JSONObject provider = new JSONObject()
          .put("kind", "pollinations")
          .put("baseUrl", "http://127.0.0.1:" + server.getLocalPort())
          .put("model", "openai");
      JSONObject result = new ProviderClient().plan(provider, "", "set a 5 minute timer", "[]");

      assertTrue(result.getBoolean("ok"));
      assertEquals(1, result.getJSONArray("steps").length());
      assertEquals("set_timer", result.getJSONArray("steps").getJSONObject(0).getString("tool"));
      assertEquals("Timer set.", result.getString("final"));
    } finally {
      server.close();
      responder.join(1000);
    }
  }

  @Test
  public void openAiChatReplyWithoutToolCallsReturnsNoSteps() throws Exception {
    ServerSocket server = new ServerSocket(0, 1, InetAddress.getByName("127.0.0.1"));
    Thread responder = new Thread(() -> {
      try (Socket socket = server.accept()) {
        BufferedReader reader = new BufferedReader(
            new InputStreamReader(socket.getInputStream(), StandardCharsets.UTF_8));
        String line;
        while ((line = reader.readLine()) != null && !line.isEmpty()) {
          // consume request headers
        }
        String body = "{\"choices\":[{\"message\":{\"role\":\"assistant\","
            + "\"content\":\"Hi! I'm Agent. How can I help?\"}}]}";
        byte[] bytes = body.getBytes(StandardCharsets.UTF_8);
        String headers = "HTTP/1.1 200 OK\r\nContent-Type: application/json\r\n"
            + "Content-Length: " + bytes.length + "\r\nConnection: close\r\n\r\n";
        OutputStream out = socket.getOutputStream();
        out.write(headers.getBytes(StandardCharsets.UTF_8));
        out.write(bytes);
        out.flush();
      } catch (Exception ignored) {
      }
    });
    responder.start();

    try {
      JSONObject provider = new JSONObject()
          .put("kind", "openai")
          .put("baseUrl", "http://127.0.0.1:" + server.getLocalPort())
          .put("model", "gpt-test");
      JSONObject result = new ProviderClient().plan(provider, "test-key", "Hello", "[]");

      assertTrue(result.getBoolean("ok"));
      assertEquals(0, result.getJSONArray("steps").length());
      assertEquals("Hi! I'm Agent. How can I help?", result.getString("final"));
    } finally {
      server.close();
      responder.join(1000);
    }
  }

  @Test
  public void nextActionParsesOneAction() throws Exception {
    ServerSocket server = new ServerSocket(0, 1, InetAddress.getByName("127.0.0.1"));
    Thread responder = new Thread(() -> {
      try (Socket socket = server.accept()) {
        BufferedReader reader = new BufferedReader(
            new InputStreamReader(socket.getInputStream(), StandardCharsets.UTF_8));
        String line;
        while ((line = reader.readLine()) != null && !line.isEmpty()) {
          // consume request headers
        }
        String action = "{\"observation\":\"Chrome is open\",\"reasoning\":\"Tap the search field\","
            + "\"confidence\":0.9,\"action\":{\"type\":\"tap\",\"text\":\"Search\"}}";
        String body = "{\"choices\":[{\"message\":{\"role\":\"assistant\",\"content\":"
            + JSONObject.quote(action) + "}}]}";
        byte[] bytes = body.getBytes(StandardCharsets.UTF_8);
        String headers = "HTTP/1.1 200 OK\r\nContent-Type: application/json\r\n"
            + "Content-Length: " + bytes.length + "\r\nConnection: close\r\n\r\n";
        OutputStream out = socket.getOutputStream();
        out.write(headers.getBytes(StandardCharsets.UTF_8));
        out.write(bytes);
        out.flush();
      } catch (Exception ignored) {
      }
    });
    responder.start();

    try {
      JSONObject provider = new JSONObject()
          .put("kind", "openai")
          .put("baseUrl", "http://127.0.0.1:" + server.getLocalPort())
          .put("model", "gpt-test");
      JSONObject result = new ProviderClient().nextAction(
          provider, "test-key", "Open Chrome", "{\"foreground_app\":\"com.android.chrome\"}", "{}");

      assertTrue(result.getBoolean("ok"));
      assertEquals("tap", result.getJSONObject("action").getString("type"));
      assertEquals("Search", result.getJSONObject("action").getString("text"));
    } finally {
      server.close();
      responder.join(1000);
    }
  }
}
