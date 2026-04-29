<?php
header('Content-Type: application/json');
header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Methods: POST');
header('Access-Control-Allow-Headers: Content-Type');

require_once '../config/database.php';

$data = json_decode(file_get_contents('php://input'), true);

if (!$data || !isset($data['name']) || !isset($data['email']) || !isset($data['password']) || !isset($data['role'])) {
    http_response_code(400);
    echo json_encode(['success' => false, 'message' => 'Missing required fields']);
    exit;
}

$name = $data['name'];
$email = $data['email'];
$password = password_hash($data['password'], PASSWORD_BCRYPT);
$role = $data['role'];

if (!in_array($role, ['admin', 'manager', 'user'])) {
    http_response_code(400);
    echo json_encode(['success' => false, 'message' => 'Invalid role']);
    exit;
}

// Check if email exists
$check = $pdo->prepare("SELECT id FROM users WHERE email = ?");
$check->execute([$email]);
if ($check->rowCount() > 0) {
    http_response_code(400);
    echo json_encode(['success' => false, 'message' => 'Email already exists']);
    exit;
}

// Generate 2FA secret manually
function generateBase32Secret($length = 16) {
    $alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
    $secret = '';
    for ($i = 0; $i < $length; $i++) {
        $secret .= $alphabet[random_int(0, strlen($alphabet) - 1)];
    }
    return $secret;
}

$secret = generateBase32Secret();

$stmt = $pdo->prepare("INSERT INTO users (name, email, password, role, twofa_secret) VALUES (?, ?, ?, ?, ?)");
if ($stmt->execute([$name, $email, $password, $role, $secret])) {
    // إنشاء رابط QR code باستخدام API بديل مضمون (api.qrserver.com)
    $otpUri = "otpauth://totp/AuthSystem:" . urlencode($email) . "?secret=" . $secret . "&issuer=AuthSystem";
    $qrCodeUrl = "https://api.qrserver.com/v1/create-qr-code/?size=200x200&data=" . urlencode($otpUri);
    
    echo json_encode([
        'success' => true, 
        'message' => 'User registered successfully',
        'qrCodeUrl' => $qrCodeUrl,
        'secret' => $secret
    ]);
} else {
    http_response_code(500);
    echo json_encode(['success' => false, 'message' => 'Registration failed']);
}
?>