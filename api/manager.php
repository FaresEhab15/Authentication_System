<?php
header('Content-Type: application/json');
header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Methods: GET');
header('Access-Control-Allow-Headers: Authorization');

require_once '../src/middleware/AuthMiddleware.php';
require_once '../config/database.php';

$user = authenticate();

// Check if user has admin or manager role
if (!in_array($user['role'], ['admin', 'manager'])) {
    http_response_code(403);
    echo json_encode(['error' => 'Access denied. Manager or Admin privileges required.']);
    exit;
}

// Get basic stats for manager
$stmt = $pdo->prepare("SELECT COUNT(*) as total_users FROM users");
$stmt->execute();
$totalUsers = $stmt->fetch(PDO::FETCH_ASSOC);

$stmt = $pdo->prepare("SELECT role, COUNT(*) as count FROM users GROUP BY role");
$stmt->execute();
$rolesCount = $stmt->fetchAll(PDO::FETCH_ASSOC);

echo json_encode([
    'success' => true,
    'message' => 'Welcome to Manager Dashboard!',
    'user' => [
        'id' => $user['user_id'],
        'name' => $user['name'],
        'email' => $user['email'],
        'role' => $user['role']
    ],
    'stats' => [
        'total_users' => $totalUsers['total_users'],
        'roles_distribution' => $rolesCount
    ]
]);
?>