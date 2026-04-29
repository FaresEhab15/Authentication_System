<?php
header('Content-Type: application/json');
header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Methods: POST');
header('Access-Control-Allow-Headers: Content-Type');

require_once '../config/database.php';
require_once '../config/jwt_secret.php';
session_start();

$data = json_decode(file_get_contents('php://input'), true);

if (!isset($data['code']) || !isset($_SESSION['temp_user_id'])) {
    http_response_code(400);
    echo json_encode(['success' => false, 'message' => 'Missing 2FA code or session expired']);
    exit;
}

$userId = $_SESSION['temp_user_id'];
$code = $data['code'];

$stmt = $pdo->prepare("SELECT * FROM users WHERE id = ?");
$stmt->execute([$userId]);
$user = $stmt->fetch(PDO::FETCH_ASSOC);

if (!$user) {
    http_response_code(401);
    echo json_encode(['success' => false, 'message' => 'User not found']);
    exit;
}

function base32Decode($input) {
    $alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
    $output = '';
    $buffer = 0;
    $bits = 0;
    $input = strtoupper($input);
    for ($i = 0; $i < strlen($input); $i++) {
        $char = $input[$i];
        if ($char === '=') break;
        $pos = strpos($alphabet, $char);
        if ($pos === false) continue;
        $buffer = ($buffer << 5) | $pos;
        $bits += 5;
        if ($bits >= 8) {
            $bits -= 8;
            $output .= chr(($buffer >> $bits) & 0xFF);
        }
    }
    return $output;
}

function generateTOTP($secret, $counter) {
    $secret = base32Decode($secret);
    $counterBin = pack('N*', 0) . pack('N*', $counter);
    $hash = hash_hmac('sha1', $counterBin, $secret, true);
    $offset = ord($hash[19]) & 0xF;
    $truncated = (
        ((ord($hash[$offset]) & 0x7F) << 24) |
        ((ord($hash[$offset + 1]) & 0xFF) << 16) |
        ((ord($hash[$offset + 2]) & 0xFF) << 8) |
        (ord($hash[$offset + 3]) & 0xFF)
    );
    $otp = $truncated % 1000000;
    return str_pad($otp, 6, '0', STR_PAD_LEFT);
}

function verifyTOTP($secret, $code) {
    $counter = floor(time() / 30);
    for ($i = -1; $i <= 1; $i++) {
        if (generateTOTP($secret, $counter + $i) == $code) {
            return true;
        }
    }
    return false;
}

function generateJWT($payload) {
    $header = json_encode(['typ' => 'JWT', 'alg' => 'HS256']);
    $base64UrlHeader = str_replace(['+', '/', '='], ['-', '_', ''], base64_encode($header));
    $payload['exp'] = time() + 3600;
    $base64UrlPayload = str_replace(['+', '/', '='], ['-', '_', ''], base64_encode(json_encode($payload)));
    $signature = hash_hmac('sha256', $base64UrlHeader . "." . $base64UrlPayload, 'MySuperSecretKey123!@#', true);
    $base64UrlSignature = str_replace(['+', '/', '='], ['-', '_', ''], base64_encode($signature));
    return $base64UrlHeader . "." . $base64UrlPayload . "." . $base64UrlSignature;
}

if (verifyTOTP($user['twofa_secret'], $code)) {
    $jwt = generateJWT([
        'user_id' => $user['id'],
        'email' => $user['email'],
        'name' => $user['name'],
        'role' => $user['role']
    ]);
    
    session_destroy();
    
    // 🔴 المهم هنا 🔴
    if ($user['role'] === 'admin') {
        $redirect = '/auth-system/public/admin.html';
    } elseif ($user['role'] === 'manager') {
        $redirect = '/auth-system/public/manager.html';
    } else {
        $redirect = '/auth-system/public/user.html';
    }
    
    echo json_encode([
        'success' => true,
        'token' => $jwt,
        'user' => [
            'id' => $user['id'],
            'name' => $user['name'],
            'email' => $user['email'],
            'role' => $user['role']
        ],
        'redirect' => $redirect
    ]);
    exit;
} else {
    http_response_code(401);
    echo json_encode(['success' => false, 'message' => 'Invalid 2FA code']);
    exit;
}
?>