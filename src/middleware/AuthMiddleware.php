<?php
require_once __DIR__ . '/../../config/jwt_secret.php';

function authenticate() {
    $headers = getallheaders();
    
    if (!isset($headers['Authorization'])) {
        http_response_code(401);
        echo json_encode(['error' => 'No token provided']);
        exit;
    }
    
    $token = str_replace('Bearer ', '', $headers['Authorization']);
    
    // Manual JWT decode and verify
    $parts = explode('.', $token);
    if (count($parts) !== 3) {
        http_response_code(401);
        echo json_encode(['error' => 'Invalid token format']);
        exit;
    }
    
    $header = $parts[0];
    $payload = $parts[1];
    $signature = $parts[2];
    
    // Verify signature using JWT_SECRET from config file
    $expectedSignature = str_replace(['+', '/', '='], ['-', '_', ''], base64_encode(hash_hmac('sha256', $header . "." . $payload, JWT_SECRET, true)));
    
    if ($signature !== $expectedSignature) {
        http_response_code(401);
        echo json_encode(['error' => 'Invalid signature']);
        exit;
    }
    
    // Decode payload
    $payloadJson = base64_decode(str_replace(['-', '_'], ['+', '/'], $payload));
    $user = json_decode($payloadJson, true);
    
    // Check expiration
    if (isset($user['exp']) && $user['exp'] < time()) {
        http_response_code(401);
        echo json_encode(['error' => 'Token expired']);
        exit;
    }
    
    return $user;
}
?>