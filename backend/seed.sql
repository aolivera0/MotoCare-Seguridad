-- Limpiar datos existentes (Opcional, útil para reiniciar)
TRUNCATE TABLE "ProductoCompatibilidad", "MantenimientoUsuario", "MotoUsuario", "DetallePedido", "Pedido", "Producto", "CatalogoMoto", "Categoria", "DireccionUsuario", "Usuario" RESTART IDENTITY CASCADE;

-- 1. Crear Usuario Administrador (La contraseña es 'admin123')
-- Nota: El hash generado es de bcrypt para 'admin123'
INSERT INTO "Usuario" (nombres, apellidos, correo, password_hash, rol, estado) 
VALUES (
    'Super', 
    'Administrador', 
    'admin@motocare.com', 
    '$2b$10$KI87KDhHsqYi/EqCgPE7Auz/A1YSTuviagqMmVU./OO8KyCMrnIve', 
    'Admin', 
    'Activo'
    ),
    (
    'Fernando',
    'Gomez',
    'fernando@motocare.com',
    '$2b$10$wx85aBqqI9R5n1aJ/XCa6eksx5B.RELK6XPbN43mNm4qEtZs707xS',
    'Admin',
    'Activo'
    ),
    (
    'Laura',
    'Leal',
    'laura@motocare.com',
    '$2b$10$DBERQlKfVmF8o7gg1U.R1uh7gmnj5rkK3BNzdyRIRcmRNHwOnrNp.',
    'Admin',
    'Activo'
);

-- 2. (Bloque eliminado para evitar categorias repetidas)

-- 3. (Bloque de motos original eliminado para evitar motos repetidas, se usará el catálogo final de abajo)

-- ===========================
-- USUARIOS
-- ===========================

INSERT INTO "Usuario"
("nombres","apellidos","correo","password_hash","rol","estado")
VALUES
(
'Carlos',
'Restrepo',
'carlos@motocare.com',
'$2b$10$KI87KDhHsqYi/EqCgPE7Auz/A1YSTuviagqMmVU./OO8KyCMrnIve',
'Vendedor',
'Activo'
),
(
'Maria',
'Gomez',
'maria@motocare.com',
'$2b$10$KI87KDhHsqYi/EqCgPE7Auz/A1YSTuviagqMmVU./OO8KyCMrnIve',
'Comprador',
'Activo'
),
(
'Juan',
'Pérez',
'juan.perez@gmail.com',
'$2b$10$oAz1b8qVwEtMU0smMqbu3eUF3fcb8C/CmE.ChQzmKsmR5R0to5/Qu',
'Comprador',
'Activo'
),
(
'María',
'Rodríguez',
'maria.rodriguez@gmail.com',
'$2b$10$osS67JooLxOPw64HUYei0O/AGFKgbjXw1Edx9ydExbQcgs.lTUt.6',
'Comprador',
'Activo'
),
(
'Andrés',
'Morales',
'andres.morales@gmail.com',
'$2b$10$Zq9h5l00mcVCOsLuMeCfPOIjgVTjrr7GkiMGt932yPGT/WXU2/zIK',
'Comprador',
'Activo'
),
(
'Natalia',
'Herrera',
'natalia.herrera@gmail.com',
'$2b$10$2QOZYpU/tlYpIxqmmYGGSuwpTO8SOlNDcmsErAgGT9p6CXuWxVYp2',
'Comprador',
'Activo'
),
(
'Sebastián',
'Castro',
'sebastian.castro@gmail.com',
'$2b$10$7kAVqH0bbtkU5Isgaqx5COzuLDwl7l/KbXgTwhzleaOI5taW4CEwG',
'Comprador',
'Activo'
),
(
'Diego',
'Ramírez',
'diego.ramirez@motocare.com',
'$2b$10$DT8RruO69qilQtzBIy/icuvN5En0LKosOYNXN8HrFRF7JSWKCOXfK',
'Vendedor',
'Activo'
),
(
'Camila',
'Torres',
'camila.torres@motocare.com',
'$2b$10$2316i7SZApW4WllyT8TgI.8nniLvB0USUD/EA73MILIbiHioUFr06',
'Vendedor',
'Activo'
),
(
'Felipe',
'Martínez',
'felipe.martinez@motocare.com',
'$2b$10$6a8VTUOnfhLNECzM6M1hO..QIyFs9v5MV8CcqNgeOXtZJahhbssTu',
'Vendedor',
'Activo'
),
(
'Valentina',
'Rojas',
'valentina.rojas@motocare.com',
'$2b$10$n.KtcVGtosnklXtfFpVQhugL4XfwF7gl01b8vP5uCLoCjQUSOc8lW',
'Vendedor',
'Activo'
),
(
'Santiago',
'Vargas',
'santiago.vargas@motocare.com',
'$2b$10$APcyxOh4iM4wd5TiZLUxpu4kZnJFn5Zjsh2quCmgpbtyCzy1HBe52',
'Vendedor',
'Activo'
);

-- ===========================
-- CATEGORIAS
-- ===========================

INSERT INTO "Categoria" ("nombre")
VALUES
('Aceites'),
('Llantas'),
('Frenos'),
('Filtros'),
('Accesorios');

-- ===========================
-- CATALOGO DE MOTOS
-- ===========================

INSERT INTO "CatalogoMoto"
("marca","modelo","anio","cilindraje")
VALUES
('Yamaha','FZ 2.0',2023,150),
('Yamaha','MT-15',2024,155),
('Yamaha','XTZ 125',2023,125),
('Yamaha','R15 V4',2024,155),
('Yamaha','SZ-RR',2022,150),

('Honda','CB 160F',2022,160),
('Honda','XR150L',2023,150),
('Honda','CB190R',2024,184),
('Honda','XR190L',2023,184),
('Honda','XRE 300',2024,291),

('Suzuki','GN125',2021,125),
('Suzuki','Gixxer 150',2023,155),
('Suzuki','DR150',2024,150),
('Suzuki','V-Strom 250 SX',2024,249),

('AKT','NKD 125',2024,125),
('AKT','CR4 162',2023,162),
('AKT','TT DS 200',2024,200),
('AKT','TTR 200',2023,197),

('Bajaj','Pulsar NS 200',2024,199),
('Bajaj','Pulsar N250',2024,249),
('Bajaj','Boxer CT100',2022,102),

('TVS','Apache RTR 160 4V',2024,160),
('TVS','Apache RTR 200 4V',2023,197),

('KTM','Duke 200',2024,199),
('KTM','RC 390',2023,373),

('Royal Enfield','Hunter 350',2024,349);

-- ===========================
-- PRODUCTOS
-- ===========================

INSERT INTO "Producto"
(
"id_vendedor",
"id_categoria",
"nombre",
"precio",
"stock",
"imagen_url",
"estado_moderacion"
)
VALUES
(
1,
1,
'Aceite Castrol Power1 20W50',
54000.00,
50,
'https://motocare-imagenes-navarro8.s3.us-east-2.amazonaws.com/productos/b061a44b-9daf-4d56-a5b9-22b599d9fd02.jpg',
'Aprobado'
),
(
8,
1,
'Aceite Motul 7100 10W40',
89000.00,
20,
'https://motocare-imagenes-navarro8.s3.us-east-2.amazonaws.com/productos/5a56bcc0-19f9-472e-a746-70ea10b545a5.jpg',
'Aprobado'
),
(
9,
1,
'Aceite Motul 300V Factory Line 10W40',
128000.00,
15,
'https://motocare-imagenes-navarro8.s3.us-east-2.amazonaws.com/productos/015b89b4-2a15-4b7e-9651-88fe7448a192.jpg',
'Aprobado'
),
(
10,
1,
'Aceite Castrol Power1 Racing 10W40',
76000.00,
24,
'https://motocare-imagenes-navarro8.s3.us-east-2.amazonaws.com/productos/c47117ec-a2b1-494d-8692-2cb2aeb7305b.jpg',
'Aprobado'
),
(
11,
1,
'Aceite Castrol Activ 20W50',
46000.00,
40,
'https://motocare-imagenes-navarro8.s3.us-east-2.amazonaws.com/productos/ac016c38-3556-4560-a8ba-de13ed410f5c.jpg',
'Aprobado'
),
(
12,
1,
'Aceite Shell Advance AX7 10W40',
68000.00,
32,
'https://motocare-imagenes-navarro8.s3.us-east-2.amazonaws.com/productos/a2df6f78-d904-47bd-aad8-fc3ce0d0ffbb.jpg',
'Aprobado'
),
(
8,
1,
'Aceite Shell Advance Ultra 15W50',
95000.00,
18,
'https://motocare-imagenes-navarro8.s3.us-east-2.amazonaws.com/productos/c167c951-310c-4f21-bfe1-a2ee930707bc.jpg',
'Aprobado'
),
(
8,
2,
'Llanta Michelin Pilot Street Delantera',
235000.00,
10,
'https://motocare-imagenes-navarro8.s3.us-east-2.amazonaws.com/productos/4554eb1a-4cf0-48cd-9e7c-32b818253148.jpg',
'Aprobado'
),
(
10,
2,
'Llanta Metzeler Sportec Street Delantera',
255000.00,
11,
'https://motocare-imagenes-navarro8.s3.us-east-2.amazonaws.com/productos/bd84d88c-cc5a-4c46-ae6c-5277239920b2.jpg',
'Aprobado'
),
(
12,
2,
'Llanta Pirelli Angel City Delantera',
240000.00,
12,
'https://motocare-imagenes-navarro8.s3.us-east-2.amazonaws.com/productos/2137328c-84c3-46a8-8170-b15d5a899fec.jpg',
'Aprobado'
),
(
9,
2,
'Llanta IRC Road Winner Delantera',
170000.00,
16,
'https://motocare-imagenes-navarro8.s3.us-east-2.amazonaws.com/productos/c638bfe1-4558-46cf-8164-f2db2620cf83.jpg',
'Aprobado'
),
(
8,
3,
'Pastillas de freno traseras Yamaha',
69000.00,
22,
'https://motocare-imagenes-navarro8.s3.us-east-2.amazonaws.com/productos/afcb47a2-5dae-4637-a5f6-f2e2eff1abd7.jpg',
'Aprobado'
),
(
10,
3,
'Pastillas de freno Bajaj Pulsar NS200',
81000.00,
20,
'https://motocare-imagenes-navarro8.s3.us-east-2.amazonaws.com/productos/36d9ec66-5ead-4520-a46f-407a4ce004f5.jpg',
'Aprobado'
),
(
11,
3,
'Pastillas de freno AKT NKD 125',
58000.00,
26,
'https://motocare-imagenes-navarro8.s3.us-east-2.amazonaws.com/productos/ff39a4e8-b865-4075-99bb-a962ae51f275.jpg',
'Aprobado'
),
(
8,
3,
'Disco de freno delantero Honda CB160F',
158000.00,
10,
'https://motocare-imagenes-navarro8.s3.us-east-2.amazonaws.com/productos/991f3a3f-09cf-47e7-bb87-9ba84b602865.jpg',
'Aprobado'
),
(
9,
3,
'Disco de freno trasero Pulsar NS200',
182000.00,
7,
'https://motocare-imagenes-navarro8.s3.us-east-2.amazonaws.com/productos/4b070481-855c-4c75-8985-691c12de3ffd.jpg',
'Aprobado'
),
(
10,
3,
'Zapatas de freno Suzuki GN125',
47000.00,
28,
'https://motocare-imagenes-navarro8.s3.us-east-2.amazonaws.com/productos/5ea33bbf-a21d-4e5e-8e49-277e90c757a9.jpg',
'Aprobado'
),
(
12,
3,
'Kit bomba de freno delantera universal',
139000.00,
9,
'https://motocare-imagenes-navarro8.s3.us-east-2.amazonaws.com/productos/052849b4-b4dc-428b-b846-e0cd7b0f36b1.jpg',
'Aprobado'
),
(
8,
3,
'Manguera de freno mallada universal',
96000.00,
14,
'https://motocare-imagenes-navarro8.s3.us-east-2.amazonaws.com/productos/1e33d913-b1dc-40bd-8f16-ee7181cd3775.jpg',
'Aprobado'
),
(
9,
3,
'Liquido de frenos DOT 4 Motul',
39000.00,
35,
'https://motocare-imagenes-navarro8.s3.us-east-2.amazonaws.com/productos/6adebde6-1fb5-47d8-b9ea-b4a4ec7a394e.webp',
'Aprobado'
),
(
11,
3,
'Kit reparación cáliper delantero',
86000.00,
13,
'https://motocare-imagenes-navarro8.s3.us-east-2.amazonaws.com/productos/5ef91839-0338-4f83-886f-20c0e88fdda4.webp',
'Pendiente'
),
(
10,
4,
'Filtro de aceite Bajaj Pulsar NS200',
36000.00,
29,
'https://motocare-imagenes-navarro8.s3.us-east-2.amazonaws.com/productos/47ef0d13-6147-4e68-a746-fb78cd806367.webp',
'Aprobado'
),
(
11,
4,
'Filtro de aire Pulsar N250',
33000.00,
22,
'https://motocare-imagenes-navarro8.s3.us-east-2.amazonaws.com/productos/bf014acc-2dcb-4d01-bd72-ed8758b6cbfb.webp',
'Aprobado'
),
(
12,
4,
'Filtro de combustible universal',
21000.00,
48,
'https://motocare-imagenes-navarro8.s3.us-east-2.amazonaws.com/productos/8228193a-8c66-4358-9772-f9984177dd04.webp',
'Aprobado'
),
(
10,
4,
'Filtro de aceite TVS Apache RTR 200',
35000.00,
20,
'https://motocare-imagenes-navarro8.s3.us-east-2.amazonaws.com/productos/01ed7736-29ec-42b6-bf07-88995960ecc0.webp',
'Pendiente'
),
(
8,
5,
'Maletero rígido 45L universal',
265000.00,
8,
'https://motocare-imagenes-navarro8.s3.us-east-2.amazonaws.com/productos/8a1c05d1-27d9-4a5f-9de1-d8c5ebaa639f.webp',
'Aprobado'
),
(
9,
5,
'Baúl para motocicleta 35L',
185000.00,
12,
'https://motocare-imagenes-navarro8.s3.us-east-2.amazonaws.com/productos/6eb28d9d-ad47-4405-9b3e-507927973ff2.webp',
'Aprobado'
),
(
10,
5,
'Defensas laterales para motocicleta',
145000.00,
15,
'https://motocare-imagenes-navarro8.s3.us-east-2.amazonaws.com/productos/c0f1133d-51a4-4730-91c9-3221903a7a31.webp',
'Aprobado'
),
(
11,
5,
'Sliders universales de protección',
98000.00,
20,
'https://motocare-imagenes-navarro8.s3.us-east-2.amazonaws.com/productos/51aa489f-4895-45aa-a9ba-2ba3df20b134.webp',
'Aprobado'
),
(
12,
5,
'Puños deportivos antideslizantes',
42000.00,
35,
'https://motocare-imagenes-navarro8.s3.us-east-2.amazonaws.com/productos/3426e646-d329-4547-ba0f-2e4f6532ebbb.webp',
'Aprobado'
),
(
8,
5,
'Espejos deportivos universales',
78000.00,
18,
'https://motocare-imagenes-navarro8.s3.us-east-2.amazonaws.com/productos/852b0953-3d54-4deb-8b9f-3a82d8fe1297.webp',
'Aprobado'
),
(
9,
5,
'Protector de tanque transparente',
28000.00,
40,
'https://motocare-imagenes-navarro8.s3.us-east-2.amazonaws.com/productos/eb5a4443-6b1a-4daa-8467-b339c64b2853.webp',
'Aprobado'
),
(
10,
5,
'Cargador USB para motocicleta',
59000.00,
26,
'https://motocare-imagenes-navarro8.s3.us-east-2.amazonaws.com/productos/4d445354-7c0d-45b9-9507-cf7218a9fac5.webp',
'Aprobado'
),
(
11,
5,
'Alarma para motocicleta con control',
135000.00,
9,
'https://motocare-imagenes-navarro8.s3.us-east-2.amazonaws.com/productos/bfca1c69-32a3-45cc-94d6-a1b189ad55d0.webp',
'Aprobado'
),
(
8,
5,
'Candado de disco con alarma',
92000.00,
16,
'https://motocare-imagenes-navarro8.s3.us-east-2.amazonaws.com/productos/89074eec-bfb0-490c-bf90-0015cb70dcaa.webp',
'Aprobado'
),
(
9,
5,
'Funda impermeable para motocicleta',
65000.00,
24,
'https://motocare-imagenes-navarro8.s3.us-east-2.amazonaws.com/productos/840ef156-ff16-4db6-a3ad-173f4cede54d.webp',
'Aprobado'
),
(
10,
5,
'Intercomunicador Bluetooth para casco',
315000.00,
7,
'https://motocare-imagenes-navarro8.s3.us-east-2.amazonaws.com/productos/6695bba2-405a-42a4-b05b-7b509a51ae01.webp',
'Pendiente'
),
(
11,
5,
'Kit de luces LED auxiliares',
118000.00,
14,
'https://motocare-imagenes-navarro8.s3.us-east-2.amazonaws.com/productos/125c7c9c-ad0a-40ad-949c-0f95e10cd663.webp',
'Pendiente'
),
(
12,
5,
'Parabrisas universal ahumado',
158000.00,
11,
'https://motocare-imagenes-navarro8.s3.us-east-2.amazonaws.com/productos/ed91b044-679f-4a96-8427-7437cf7890f5.webp',
'Pendiente'
);

-- ===========================
-- COMPATIBILIDAD
-- ===========================

INSERT INTO "ProductoCompatibilidad"
("id_producto","id_catalogo_moto")
VALUES
(1,5),(1,15),(1,24),(1,16),(1,19),(1,25),(1,6),(1,18),(1,1),(1,11),
(2,13),(2,7),(2,8),(2,11),(2,17),(2,25),(2,9),(2,18),(2,16),(2,2),
(3,1),(3,2),(3,14),(3,5),(3,8),(3,16),(3,3),(3,24),(3,4),(3,18),
(4,23),(4,24),(4,14),(4,19),(4,6),(4,7),(4,12),(4,21),(4,9),(4,26),
(5,14),(5,20),(5,15),(5,3),(5,25),(5,8),(5,18),(5,2),(5,6),(5,10),
(6,15),(6,2),(6,12),(6,8),(6,3),(6,9),(6,26),(6,5),(6,20),(6,23),
(7,26),(7,1),(7,14),(7,20),(7,4),(7,2),(7,7),(7,21),(7,8),(7,15),
(8,16),(8,2),(8,15),(8,26),(8,5),(8,12),(8,9),(8,1),(8,4),(8,17),
(9,7),(9,20),(9,24),(9,1),(9,23),(9,9),(9,18),(9,3),(9,4),(9,2),
(10,15),(10,6),(10,24),(10,1),(10,2),(10,20),(10,8),(10,5),(10,16),(10,26),
(11,14),(11,25),(11,2),(11,23),(11,16),(11,20),(11,12),(11,6),(11,15),(11,21),
(12,1),(12,2),(12,3),(12,4),(12,5),(13,19),(13,20),(13,21),(14,15),(14,16),
(14,17),(14,18),(15,6),(15,7),(15,8),(15,9),(15,10),(16,19),(16,20),(17,11),
(17,12),(17,13),(17,14),(18,1),(18,2),(18,3),(18,4),(18,5),(18,6),(18,7),
(18,8),(18,9),(18,10),(18,11),(18,12),(18,13),(18,14),(18,15),(18,16),(18,17),
(18,18),(18,19),(18,20),(18,21),(18,22),(18,23),(18,24),(18,25),(18,26),(19,1),
(19,2),(19,3),(19,4),(19,5),(19,6),(19,7),(19,8),(19,9),(19,10),(19,11),
(19,12),(19,13),(19,14),(19,15),(19,16),(19,17),(19,18),(19,19),(19,20),(19,21),
(19,22),(19,23),(19,24),(19,25),(19,26),(20,1),(20,2),(20,3),(20,4),(20,5),
(20,6),(20,7),(20,8),(20,9),(20,10),(20,11),(20,12),(20,13),(20,14),(20,15),
(20,16),(20,17),(20,18),(20,19),(20,20),(20,21),(20,22),(20,23),(20,24),(20,25),
(20,26),(21,23),(21,1),(21,4),(22,2),(22,4),(22,15),(22,6),(22,10),(22,7),
(22,23),(22,1),(22,20),(22,21),(23,19),(23,20),(24,1),(24,2),(24,3),(24,4),
(24,5),(24,6),(24,7),(24,8),(24,9),(24,10),(24,11),(24,12),(24,13),(24,14),
(24,15),(24,16),(24,17),(24,18),(24,19),(24,20),(24,21),(24,22),(24,23),(24,24),
(24,25),(24,26),(25,1),(25,16),(25,18),(25,2),(25,6),(25,9),(25,13),(25,26),
(25,3),(25,5),(26,1),(26,2),(26,3),(26,4),(26,5),(26,6),(26,7),(26,8),
(26,9),(26,10),(26,11),(26,12),(26,13),(26,14),(26,15),(26,16),(26,17),(26,18),
(26,19),(26,20),(26,21),(26,22),(26,23),(26,24),(26,25),(26,26),(27,1),(27,2),
(27,3),(27,4),(27,5),(27,6),(27,7),(27,8),(27,9),(27,10),(27,11),(27,12),
(27,13),(27,14),(27,15),(27,16),(27,17),(27,18),(27,19),(27,20),(27,21),(27,22),
(27,23),(27,24),(27,25),(27,26),(28,18),(28,4),(28,11),(29,1),(29,2),(29,3),
(29,4),(29,5),(29,6),(29,7),(29,8),(29,9),(29,10),(29,11),(29,12),(29,13),
(29,14),(29,15),(29,16),(29,17),(29,18),(29,19),(29,20),(29,21),(29,22),(29,23),
(29,24),(29,25),(29,26),(30,1),(30,2),(30,3),(30,4),(30,5),(30,6),(30,7),
(30,8),(30,9),(30,10),(30,11),(30,12),(30,13),(30,14),(30,15),(30,16),(30,17),
(30,18),(30,19),(30,20),(30,21),(30,22),(30,23),(30,24),(30,25),(30,26),(31,1),
(31,2),(31,3),(31,4),(31,5),(31,6),(31,7),(31,8),(31,9),(31,10),(31,11),
(31,12),(31,13),(31,14),(31,15),(31,16),(31,17),(31,18),(31,19),(31,20),(31,21),
(31,22),(31,23),(31,24),(31,25),(31,26),(32,1),(32,2),(32,3),(32,4),(32,5),
(32,6),(32,7),(32,8),(32,9),(32,10),(32,11),(32,12),(32,13),(32,14),(32,15),
(32,16),(32,17),(32,18),(32,19),(32,20),(32,21),(32,22),(32,23),(32,24),(32,25),
(32,26),(33,1),(33,2),(33,3),(33,4),(33,5),(33,6),(33,7),(33,8),(33,9),
(33,10),(33,11),(33,12),(33,13),(33,14),(33,15),(33,16),(33,17),(33,18),(33,19),
(33,20),(33,21),(33,22),(33,23),(33,24),(33,25),(33,26),(34,1),(34,2),(34,3),
(34,4),(34,5),(34,6),(34,7),(34,8),(34,9),(34,10),(34,11),(34,12),(34,13),
(34,14),(34,15),(34,16),(34,17),(34,18),(34,19),(34,20),(34,21),(34,22),(34,23),
(34,24),(34,25),(34,26),(35,1),(35,2),(35,3),(35,4),(35,5),(35,6),(35,7),
(35,8),(35,9),(35,10),(35,11),(35,12),(35,13),(35,14),(35,15),(35,16),(35,17),
(35,18),(35,19),(35,20),(35,21),(35,22),(35,23),(35,24),(35,25),(35,26),(36,1),
(36,2),(36,3),(36,4),(36,5),(36,6),(36,7),(36,8),(36,9),(36,10),(36,11),
(36,12),(36,13),(36,14),(36,15),(36,16),(36,17),(36,18),(36,19),(36,20),(36,21),
(36,22),(36,23),(36,24),(36,25),(36,26),(37,1),(37,2),(37,3),(37,4),(37,5),
(37,6),(37,7),(37,8),(37,9),(37,10),(37,11),(37,12),(37,13),(37,14),(37,15),
(37,16),(37,17),(37,18),(37,19),(37,20),(37,21),(37,22),(37,23),(37,24),(37,25),
(37,26),(38,1),(38,2),(38,3),(38,4),(38,5),(38,6),(38,7),(38,8),(38,9),
(38,10),(38,11),(38,12),(38,13),(38,14),(38,15),(38,16),(38,17),(38,18),(38,19),
(38,20),(38,21),(38,22),(38,23),(38,24),(38,25),(38,26),(39,1),(39,2),(39,3),
(39,4),(39,5),(39,6),(39,7),(39,8),(39,9),(39,10),(39,11),(39,12),(39,13),
(39,14),(39,15),(39,16),(39,17),(39,18),(39,19),(39,20),(39,21),(39,22),(39,23),
(39,24),(39,25),(39,26);

-- ===========================
-- GARAJE DE MARIA (Comprador id=3)
-- ===========================

INSERT INTO "MotoUsuario"
("id_usuario", "id_catalogo_moto", "kilometraje_actual", "updated_at")
VALUES
(3, 1, 15500, NOW()), -- Yamaha FZ 2.0 con 15500 km
(3, 2, 8200, NOW());  -- Yamaha MT-15 con 8200 km

