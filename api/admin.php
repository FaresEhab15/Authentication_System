<?php
header('Content-Type: application/json');
header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Methods: GET');
header('Access-Control-Allow-Headers: Authorization');

require_once '../src/middleware/AuthMiddleware.php';
require_once '../config/database.php';

$user = authenticate();

// Check if user has admin role
if ($user['role'] !== 'admin') {
    http_response_code(403);
    echo json_encode(['error' => 'Access denied. Admin privileges required.']);
    exit;
}

// Get all users
$stmt = $pdo->prepare("SELECT id, name, email, role, created_at FROM users ORDER BY id");
$stmt->execute();
$users = $stmt->fetchAll(PDO::FETCH_ASSOC);

// Return response
echo json_encode([
    'success' => true,
    'message' => 'Welcome Admin!',
    'users' => $users
]);
?>