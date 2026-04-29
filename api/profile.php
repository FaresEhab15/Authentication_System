<?php
header('Content-Type: application/json');
header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Methods: GET');
header('Access-Control-Allow-Headers: Authorization');

require_once '../src/middleware/AuthMiddleware.php';
require_once '../config/database.php';

$user = authenticate();

$stmt = $pdo->prepare("SELECT id, name, email, role, created_at FROM users WHERE id = ?");
$stmt->execute([$user['user_id']]);
$userData = $stmt->fetch(PDO::FETCH_ASSOC);

echo json_encode([
    'success' => true,
    'profile' => $userData
]);
?>