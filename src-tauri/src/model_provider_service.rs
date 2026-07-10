use serde::{Deserialize, Serialize};
use serde_json::{json, Value};
use std::{
    error::Error,
    fmt,
    io::{Read, Write},
    net::{TcpStream, ToSocketAddrs},
    time::Duration,
};

const DETECTION_ENDPOINTS: &[(&str, &str, &str)] = &[
    (
        "http://127.0.0.1:1234/v1/models",
        "LM Studio",
        "http://127.0.0.1:1234/v1",
    ),
    (
        "http://localhost:1234/v1/models",
        "LM Studio",
        "http://localhost:1234/v1",
    ),
    (
        "http://127.0.0.1:11434/v1/models",
        "Ollama",
        "http://127.0.0.1:11434/v1",
    ),
    (
        "http://localhost:11434/v1/models",
        "Ollama",
        "http://localhost:11434/v1",
    ),
];

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ModelProviderInput {
    pub provider_type: String,
    pub base_url: String,
    pub api_key: String,
    pub default_model: String,
    pub temperature: f64,
    pub max_tokens: u32,
    pub context_length: u32,
    pub stream_response: bool,
}

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ChatCompletionInput {
    pub provider: ModelProviderInput,
    pub messages: Vec<ChatMessageInput>,
}

#[derive(Debug, Clone, Deserialize, Serialize)]
pub struct ChatMessageInput {
    pub role: String,
    pub content: String,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ConnectionResult {
    pub provider_type: Option<String>,
    pub base_url: String,
    pub models: Vec<String>,
    pub url: String,
    pub message: String,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ChatCompletionResult {
    pub content: String,
    pub url: String,
}

#[derive(Debug, Clone)]
struct ParsedUrl {
    host: String,
    port: u16,
    path: String,
}

#[derive(Debug, Clone)]
struct HttpResponse {
    status: u16,
    body: String,
}

#[derive(Debug)]
pub enum ModelProviderError {
    InvalidBaseUrl,
    NoLocalServer(Vec<String>),
    NoModels(String),
    Request(String),
    InvalidResponse(String),
}

impl fmt::Display for ModelProviderError {
    fn fmt(&self, formatter: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            Self::InvalidBaseUrl => write!(
                formatter,
                "Invalid base URL. Use an http:// local provider URL."
            ),
            Self::NoLocalServer(errors) => {
                if errors.is_empty() {
                    write!(formatter, "No local model server found.")
                } else {
                    write!(
                        formatter,
                        "No local model server found. {}",
                        errors.join(" | ")
                    )
                }
            }
            Self::NoModels(message) => write!(formatter, "{message}"),
            Self::Request(message) => write!(formatter, "{message}"),
            Self::InvalidResponse(message) => write!(formatter, "{message}"),
        }
    }
}

impl Error for ModelProviderError {}

pub fn auto_detect_provider() -> Result<ConnectionResult, ModelProviderError> {
    let mut errors = Vec::new();

    for (url, provider_type, base_url) in DETECTION_ENDPOINTS {
        match get_models(url, "", Duration::from_secs(5)) {
            Ok(models) if models.is_empty() => {
                return Err(ModelProviderError::NoModels(format!(
                    "{provider_type} detected but no model loaded."
                )));
            }
            Ok(models) => {
                let message = format!("{provider_type} detected");
                println!("[SKP] {message}: {url}");
                return Ok(ConnectionResult {
                    provider_type: Some((*provider_type).to_string()),
                    base_url: (*base_url).to_string(),
                    models,
                    url: (*url).to_string(),
                    message,
                });
            }
            Err(error) => errors.push(format!("{url}: {error}")),
        }
    }

    Err(ModelProviderError::NoLocalServer(errors))
}

pub fn test_provider_connection(
    provider: ModelProviderInput,
) -> Result<ConnectionResult, ModelProviderError> {
    let urls = model_endpoint_candidates(&provider.base_url)?;
    let mut errors = Vec::new();

    for url in urls {
        match get_models(&url, &provider.api_key, Duration::from_secs(5)) {
            Ok(models) if models.is_empty() => {
                return Err(ModelProviderError::NoModels(
                    "Server found but no model loaded.".to_string(),
                ));
            }
            Ok(models) => {
                return Ok(ConnectionResult {
                    provider_type: Some(provider.provider_type.clone()),
                    base_url: ensure_v1_base_url(&provider.base_url)?,
                    models,
                    url,
                    message: "Connection successful.".to_string(),
                });
            }
            Err(error) => errors.push(error.to_string()),
        }
    }

    Err(ModelProviderError::Request(
        errors
            .first()
            .cloned()
            .unwrap_or_else(|| "Connection test failed.".to_string()),
    ))
}

pub fn chat_completion(
    input: ChatCompletionInput,
) -> Result<ChatCompletionResult, ModelProviderError> {
    let endpoint = chat_endpoint(&input.provider.base_url)?;
    println!("[SKP] Chat completion URL: {endpoint}");
    let _stream_requested = input.provider.stream_response;

    let body = json!({
        "model": input.provider.default_model,
        "messages": input.messages,
        "temperature": input.provider.temperature,
        "max_tokens": input.provider.max_tokens,
        "stream": false,
        "options": {
            "num_ctx": input.provider.context_length,
        },
    })
    .to_string();
    let response = http_request(
        "POST",
        &endpoint,
        input.provider.api_key.trim(),
        Some(&body),
        Duration::from_secs(60),
    )?;
    println!("[SKP] Chat completion HTTP status: {}", response.status);

    if !(200..300).contains(&response.status) {
        return Err(status_error(response.status, response.body));
    }

    let data: Value = serde_json::from_str(&response.body)
        .map_err(|error| ModelProviderError::InvalidResponse(error.to_string()))?;
    let content = data
        .get("choices")
        .and_then(Value::as_array)
        .and_then(|choices| choices.first())
        .and_then(|choice| choice.get("message"))
        .and_then(|message| message.get("content"))
        .and_then(Value::as_str)
        .ok_or_else(|| {
            ModelProviderError::InvalidResponse(
                "The provider returned an unexpected response shape.".to_string(),
            )
        })?;

    Ok(ChatCompletionResult {
        content: content.to_string(),
        url: endpoint,
    })
}

fn get_models(
    url: &str,
    api_key: &str,
    timeout: Duration,
) -> Result<Vec<String>, ModelProviderError> {
    println!("[SKP] Model request URL: {url}");
    let response = http_request("GET", url, api_key, None, timeout)?;
    println!("[SKP] Model request HTTP status: {}", response.status);

    if !(200..300).contains(&response.status) {
        return Err(status_error(response.status, response.body));
    }

    let data: Value = serde_json::from_str(&response.body)
        .map_err(|error| ModelProviderError::InvalidResponse(error.to_string()))?;
    Ok(data
        .get("data")
        .and_then(Value::as_array)
        .map(|items| {
            items
                .iter()
                .filter_map(|item| item.get("id").and_then(Value::as_str).map(str::to_string))
                .collect::<Vec<_>>()
        })
        .unwrap_or_default())
}

fn http_request(
    method: &str,
    url: &str,
    api_key: &str,
    body: Option<&str>,
    timeout: Duration,
) -> Result<HttpResponse, ModelProviderError> {
    let parsed = parse_http_url(url)?;
    let address = (parsed.host.as_str(), parsed.port)
        .to_socket_addrs()
        .map_err(|error| ModelProviderError::Request(format!("Invalid base URL: {error}")))?
        .next()
        .ok_or(ModelProviderError::InvalidBaseUrl)?;
    let mut stream = TcpStream::connect_timeout(&address, timeout).map_err(|error| {
        println!("[SKP] Connection error for {url}: {error}");
        if error.kind() == std::io::ErrorKind::TimedOut {
            ModelProviderError::Request("Request timed out.".to_string())
        } else {
            ModelProviderError::Request(
                "Connection refused. The model server may not be running.".to_string(),
            )
        }
    })?;
    stream
        .set_read_timeout(Some(timeout))
        .map_err(|error| ModelProviderError::Request(error.to_string()))?;
    stream
        .set_write_timeout(Some(timeout))
        .map_err(|error| ModelProviderError::Request(error.to_string()))?;

    let body_text = body.unwrap_or("");
    let mut request = format!(
        "{method} {} HTTP/1.1\r\nHost: {}\r\nAccept: application/json\r\nConnection: close\r\n",
        parsed.path, parsed.host
    );

    if !api_key.trim().is_empty() {
        request.push_str(&format!("Authorization: Bearer {}\r\n", api_key.trim()));
    }

    if body.is_some() {
        request.push_str("Content-Type: application/json\r\n");
        request.push_str(&format!("Content-Length: {}\r\n", body_text.len()));
    }

    request.push_str("\r\n");
    request.push_str(body_text);
    stream
        .write_all(request.as_bytes())
        .map_err(|error| ModelProviderError::Request(error.to_string()))?;

    let mut bytes = Vec::new();
    stream.read_to_end(&mut bytes).map_err(|error| {
        if error.kind() == std::io::ErrorKind::TimedOut {
            ModelProviderError::Request("Request timed out.".to_string())
        } else {
            ModelProviderError::Request(error.to_string())
        }
    })?;
    parse_http_response(&bytes)
}

fn parse_http_response(bytes: &[u8]) -> Result<HttpResponse, ModelProviderError> {
    let raw = String::from_utf8_lossy(bytes);
    let (headers, body) = raw
        .split_once("\r\n\r\n")
        .ok_or_else(|| ModelProviderError::InvalidResponse("Invalid HTTP response.".to_string()))?;
    let status = headers
        .lines()
        .next()
        .and_then(|line| line.split_whitespace().nth(1))
        .and_then(|status| status.parse::<u16>().ok())
        .ok_or_else(|| ModelProviderError::InvalidResponse("Missing HTTP status.".to_string()))?;
    let is_chunked = headers
        .lines()
        .any(|line| line.to_lowercase().contains("transfer-encoding: chunked"));
    let body = if is_chunked {
        decode_chunked_body(body)?
    } else {
        body.to_string()
    };

    Ok(HttpResponse { status, body })
}

fn decode_chunked_body(body: &str) -> Result<String, ModelProviderError> {
    let mut rest = body;
    let mut decoded = String::new();

    loop {
        let (size_line, after_size) = rest.split_once("\r\n").ok_or_else(|| {
            ModelProviderError::InvalidResponse("Invalid chunked response.".to_string())
        })?;
        let size = usize::from_str_radix(size_line.trim(), 16)
            .map_err(|error| ModelProviderError::InvalidResponse(error.to_string()))?;

        if size == 0 {
            break;
        }

        if after_size.len() < size + 2 {
            return Err(ModelProviderError::InvalidResponse(
                "Truncated chunked response.".to_string(),
            ));
        }

        decoded.push_str(&after_size[..size]);
        rest = &after_size[size + 2..];
    }

    Ok(decoded)
}

fn parse_http_url(url: &str) -> Result<ParsedUrl, ModelProviderError> {
    let trimmed = url.trim();
    let without_scheme = trimmed
        .strip_prefix("http://")
        .ok_or(ModelProviderError::InvalidBaseUrl)?;
    let (authority, path) = without_scheme
        .split_once('/')
        .unwrap_or((without_scheme, ""));
    let (host, port) = if let Some((host, port)) = authority.rsplit_once(':') {
        (
            host.to_string(),
            port.parse::<u16>()
                .map_err(|_| ModelProviderError::InvalidBaseUrl)?,
        )
    } else {
        (authority.to_string(), 80)
    };

    if host.trim().is_empty() {
        return Err(ModelProviderError::InvalidBaseUrl);
    }

    Ok(ParsedUrl {
        host,
        port,
        path: format!("/{}", path),
    })
}

fn model_endpoint_candidates(base_url: &str) -> Result<Vec<String>, ModelProviderError> {
    let normalized = normalize_base_url(base_url)?;

    if normalized.ends_with("/models") {
        return Ok(vec![normalized]);
    }

    if normalized.ends_with("/v1") {
        return Ok(vec![format!("{normalized}/models")]);
    }

    let alternate_host = alternate_localhost(&normalized);
    let mut urls = vec![
        format!("{normalized}/models"),
        format!("{normalized}/v1/models"),
    ];

    if let Some(alternate) = alternate_host {
        urls.push(format!("{alternate}/models"));
        urls.push(format!("{alternate}/v1/models"));
    }

    Ok(urls)
}

fn chat_endpoint(base_url: &str) -> Result<String, ModelProviderError> {
    let normalized = ensure_v1_base_url(base_url)?;

    if normalized.ends_with("/chat/completions") {
        Ok(normalized)
    } else {
        Ok(format!("{normalized}/chat/completions"))
    }
}

fn ensure_v1_base_url(base_url: &str) -> Result<String, ModelProviderError> {
    let normalized = normalize_base_url(base_url)?;

    if normalized.ends_with("/chat/completions") || normalized.ends_with("/v1") {
        Ok(normalized)
    } else {
        Ok(format!("{normalized}/v1"))
    }
}

fn normalize_base_url(base_url: &str) -> Result<String, ModelProviderError> {
    let trimmed = base_url.trim().trim_end_matches('/');

    if !trimmed.starts_with("http://") {
        return Err(ModelProviderError::InvalidBaseUrl);
    }

    Ok(trimmed.to_string())
}

fn alternate_localhost(base_url: &str) -> Option<String> {
    if base_url.contains("localhost") {
        Some(base_url.replace("localhost", "127.0.0.1"))
    } else if base_url.contains("127.0.0.1") {
        Some(base_url.replace("127.0.0.1", "localhost"))
    } else {
        None
    }
}

fn status_error(status: u16, body: String) -> ModelProviderError {
    println!("[SKP] Provider error body: {body}");

    match status {
        401 | 403 => ModelProviderError::Request("Invalid API key.".to_string()),
        404 => {
            ModelProviderError::Request("Invalid base URL or model endpoint not found.".to_string())
        }
        _ if body.to_lowercase().contains("model") && body.to_lowercase().contains("not found") => {
            ModelProviderError::Request("Model missing or not loaded.".to_string())
        }
        _ => ModelProviderError::Request(format!("Provider returned HTTP {status}.")),
    }
}
