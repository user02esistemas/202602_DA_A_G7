-- North Medical | Instalación en SQL Server 2022
-- Ejecutar el archivo completo en SSMS. Se requiere una instancia sin NorthMedicalDB.
-- Crea 22 tablas e inicializa los roles, las operaciones y los medios de pago.
-- Incluye 36 productos con sus presentaciones, marcas y lotes.
-- El primer administrador se registra al abrir la aplicación.
USE [master];
GO
IF DB_ID(N'NorthMedicalDB') IS NOT NULL
BEGIN
    RAISERROR(N'La base ya existe. Elija un nombre libre para la copia.', 16, 1);
    SET NOEXEC ON;
END;
GO
CREATE DATABASE [NorthMedicalDB] COLLATE Modern_Spanish_CI_AS;
GO
USE [NorthMedicalDB];
GO
SET ANSI_NULLS ON;
SET ANSI_PADDING ON;
SET ANSI_WARNINGS ON;
SET ARITHABORT ON;
SET CONCAT_NULL_YIELDS_NULL ON;
SET QUOTED_IDENTIFIER ON;
SET NUMERIC_ROUNDABORT OFF;
SET NOCOUNT ON;
SET XACT_ABORT ON;
SET DATEFORMAT ymd;
GO
IF DB_NAME() <> N'NorthMedicalDB' OR EXISTS (SELECT 1 FROM sys.tables WHERE is_ms_shipped = 0)
    THROW 51000, N'Se requiere una base nueva y vacía.', 1;

BEGIN TRY
BEGIN TRANSACTION;

-- 01. Tablas, claves primarias, claves únicas y valores predeterminados

CREATE TABLE [dbo].[persona] (
    [id_persona] INT IDENTITY(1,1) NOT NULL,
    [tipo_persona] NVARCHAR(15) NOT NULL,
    [tipo_documento] NVARCHAR(20) NULL,
    [numero_documento] NVARCHAR(20) NULL,
    [nombres] NVARCHAR(100) NULL,
    [apellidos] NVARCHAR(100) NULL,
    [razon_social] NVARCHAR(200) NULL,
    [telefono] NVARCHAR(30) NULL,
    [correo] NVARCHAR(150) NULL,
    [direccion] NVARCHAR(250) NULL,
    [activo] BIT NOT NULL CONSTRAINT [DF__persona__activo__37A5467C] DEFAULT ((1)),
    [fecha_registro] DATETIME2(0) NOT NULL CONSTRAINT [DF__persona__fecha_r__38996AB5] DEFAULT (sysdatetime()),
    CONSTRAINT [PK__persona__228148B0812A2D35] PRIMARY KEY CLUSTERED ([id_persona])
);

CREATE TABLE [dbo].[cliente] (
    [id_persona] INT NOT NULL,
    [tipo_cliente] NVARCHAR(20) NOT NULL CONSTRAINT [DF__cliente__tipo_cl__440B1D61] DEFAULT (N'MINORISTA'),
    [observaciones] NVARCHAR(500) NULL,
    [activo] BIT NOT NULL CONSTRAINT [DF__cliente__activo__44FF419A] DEFAULT ((1)),
    CONSTRAINT [PK__cliente__228148B0E6B6518B] PRIMARY KEY CLUSTERED ([id_persona])
);

CREATE TABLE [dbo].[proveedor] (
    [id_persona] INT NOT NULL,
    [nombre_contacto] NVARCHAR(150) NULL,
    [activo] BIT NOT NULL CONSTRAINT [DF__proveedor__activ__49C3F6B7] DEFAULT ((1)),
    CONSTRAINT [PK__proveedo__228148B0ADCFB3B1] PRIMARY KEY CLUSTERED ([id_persona])
);

CREATE TABLE [dbo].[usuario] (
    [id_persona] INT NOT NULL,
    [username] NVARCHAR(60) NOT NULL,
    [password_hash] NVARCHAR(255) NOT NULL,
    [revision_sesion] BIGINT NOT NULL CONSTRAINT [DF__usuario__revisio__3E52440B] DEFAULT ((0)),
    [activo] BIT NOT NULL CONSTRAINT [DF__usuario__activo__3F466844] DEFAULT ((1)),
    [fecha_registro] DATETIME2(0) NOT NULL CONSTRAINT [DF__usuario__fecha_r__403A8C7D] DEFAULT (sysdatetime()),
    CONSTRAINT [PK__usuario__228148B00C8A3B53] PRIMARY KEY CLUSTERED ([id_persona]),
    CONSTRAINT [UQ__usuario__F3DBC572432DA7D0] UNIQUE NONCLUSTERED ([username])
);

CREATE TABLE [dbo].[rol] (
    [id_rol] INT IDENTITY(1,1) NOT NULL,
    [nombre] NVARCHAR(50) NOT NULL,
    [descripcion] NVARCHAR(250) NULL,
    [descuento_maximo_pct] DECIMAL(5,2) NOT NULL CONSTRAINT [DF__rol__descuento_m__4E88ABD4] DEFAULT ((0)),
    [activo] BIT NOT NULL CONSTRAINT [DF__rol__activo__4F7CD00D] DEFAULT ((1)),
    CONSTRAINT [PK__rol__6ABCB5E01D59A5A9] PRIMARY KEY CLUSTERED ([id_rol]),
    CONSTRAINT [UQ__rol__72AFBCC682731579] UNIQUE NONCLUSTERED ([nombre])
);

CREATE TABLE [dbo].[usuario_rol] (
    [id_persona] INT NOT NULL,
    [id_rol] INT NOT NULL,
    CONSTRAINT [PK_usuario_rol] PRIMARY KEY CLUSTERED ([id_persona], [id_rol])
);

CREATE TABLE [dbo].[configuracion_sistema] (
    [id_configuracion] INT NOT NULL CONSTRAINT [DF__configura__id_co__540C7B00] DEFAULT ((1)),
    [razon_social] NVARCHAR(200) NOT NULL,
    [ruc] NVARCHAR(11) NOT NULL,
    [direccion_recojo] NVARCHAR(250) NOT NULL,
    [telefono] NVARCHAR(30) NULL,
    [correo] NVARCHAR(150) NULL,
    [moneda] NVARCHAR(3) NOT NULL CONSTRAINT [DF__configura__moned__55009F39] DEFAULT (N'PEN'),
    [porcentaje_igv] DECIMAL(5,2) NOT NULL CONSTRAINT [DF__configura__porce__55F4C372] DEFAULT ((18.00)),
    [dias_alerta_vencimiento] INT NOT NULL CONSTRAINT [DF__configura__dias___56E8E7AB] DEFAULT ((30)),
    [id_usuario_actualizacion] INT NULL,
    [fecha_actualizacion] DATETIME2(0) NOT NULL CONSTRAINT [DF__configura__fecha__57DD0BE4] DEFAULT (sysdatetime()),
    CONSTRAINT [PK__configur__16A13EBD3FCDA05D] PRIMARY KEY CLUSTERED ([id_configuracion])
);

CREATE TABLE [dbo].[auditoria_evento] (
    [id_auditoria] BIGINT IDENTITY(1,1) NOT NULL,
    [id_usuario] INT NULL,
    [modulo] NVARCHAR(80) NOT NULL,
    [accion] NVARCHAR(80) NOT NULL,
    [entidad] NVARCHAR(80) NOT NULL,
    [id_entidad] BIGINT NULL,
    [detalle_cambio] NVARCHAR(MAX) NULL,
    [fecha_evento] DATETIME2(0) NOT NULL CONSTRAINT [DF__auditoria__fecha__5E8A0973] DEFAULT (sysdatetime()),
    CONSTRAINT [PK__auditori__9644A3CE3E268D8C] PRIMARY KEY CLUSTERED ([id_auditoria])
);

CREATE TABLE [dbo].[categoria] (
    [id_categoria] INT IDENTITY(1,1) NOT NULL,
    [nombre] NVARCHAR(100) NOT NULL,
    [descripcion] NVARCHAR(500) NULL,
    [activo] BIT NOT NULL CONSTRAINT [DF__categoria__activ__571DF1D5] DEFAULT ((1)),
    CONSTRAINT [PK__categori__CD54BC5A3242CC34] PRIMARY KEY CLUSTERED ([id_categoria])
);

CREATE TABLE [dbo].[marca] (
    [id_marca] INT IDENTITY(1,1) NOT NULL,
    [nombre] NVARCHAR(100) NOT NULL,
    [activo] BIT NOT NULL CONSTRAINT [DF__marca__activo__5CD6CB2B] DEFAULT ((1)),
    CONSTRAINT [PK__marca__7E43E99EAE999C19] PRIMARY KEY CLUSTERED ([id_marca]),
    CONSTRAINT [UQ__marca__72AFBCC6FA277EA6] UNIQUE NONCLUSTERED ([nombre])
);

CREATE TABLE [dbo].[producto] (
    [id_producto] INT IDENTITY(1,1) NOT NULL,
    [id_categoria] INT NOT NULL,
    [id_marca] INT NULL,
    [codigo_producto] NVARCHAR(60) NOT NULL,
    [nombre] NVARCHAR(200) NOT NULL,
    [descripcion] NVARCHAR(MAX) NULL,
    [unidad_base] NVARCHAR(30) NOT NULL CONSTRAINT [DF__producto__unidad__60A75C0F] DEFAULT (N'UNIDAD'),
    [costo_compra_referencial] DECIMAL(14,4) NULL,
    [stock_minimo_unidades] DECIMAL(14,3) NOT NULL CONSTRAINT [DF__producto__stock___619B8048] DEFAULT ((0)),
    [controla_vencimiento] BIT NOT NULL CONSTRAINT [DF__producto__contro__628FA481] DEFAULT ((1)),
    [imagen_url] NVARCHAR(1000) NULL,
    [visible_web] BIT NOT NULL CONSTRAINT [DF__producto__visibl__6383C8BA] DEFAULT ((1)),
    [activo] BIT NOT NULL CONSTRAINT [DF__producto__activo__6477ECF3] DEFAULT ((1)),
    [fecha_registro] DATETIME2(0) NOT NULL CONSTRAINT [DF__producto__fecha___656C112C] DEFAULT (sysdatetime()),
    CONSTRAINT [PK__producto__FF341C0DEAA663EA] PRIMARY KEY CLUSTERED ([id_producto]),
    CONSTRAINT [UQ__producto__105107A8C16323E5] UNIQUE NONCLUSTERED ([codigo_producto])
);

CREATE TABLE [dbo].[producto_presentacion] (
    [id_presentacion] INT IDENTITY(1,1) NOT NULL,
    [id_producto] INT NOT NULL,
    [nombre] NVARCHAR(60) NOT NULL,
    [factor_unidades] DECIMAL(14,3) NOT NULL CONSTRAINT [DF__producto___facto__6E01572D] DEFAULT ((1)),
    [es_base] BIT NOT NULL CONSTRAINT [DF__producto___es_ba__6EF57B66] DEFAULT ((0)),
    [precio_venta] DECIMAL(14,2) NOT NULL,
    [codigo_barras] NVARCHAR(70) NULL,
    [activo] BIT NOT NULL CONSTRAINT [DF__producto___activ__6FE99F9F] DEFAULT ((1)),
    CONSTRAINT [PK__producto__5F94E0ED163A0482] PRIMARY KEY CLUSTERED ([id_presentacion]),
    CONSTRAINT [UQ_presentacion_producto] UNIQUE NONCLUSTERED ([id_presentacion], [id_producto]),
    CONSTRAINT [UQ_presentacion_nombre] UNIQUE NONCLUSTERED ([id_producto], [nombre])
);

CREATE TABLE [dbo].[producto_lote] (
    [id_producto_lote] INT IDENTITY(1,1) NOT NULL,
    [id_producto] INT NOT NULL,
    [id_presentacion] INT NOT NULL,
    [numero_lote] NVARCHAR(100) NOT NULL,
    [fecha_fabricacion] DATE NULL,
    [fecha_vencimiento] DATE NULL,
    [cantidad_grupos] DECIMAL(14,3) NOT NULL CONSTRAINT [DF__producto___canti__787EE5A0] DEFAULT ((0)),
    [cantidad_reservada] DECIMAL(14,3) NOT NULL CONSTRAINT [DF__producto___canti__797309D9] DEFAULT ((0)),
    [fecha_registro] DATETIME2(0) NOT NULL CONSTRAINT [DF__producto___fecha__7A672E12] DEFAULT (sysdatetime()),
    [fecha_actualizacion] DATETIME2(0) NOT NULL CONSTRAINT [DF__producto___fecha__7B5B524B] DEFAULT (sysdatetime()),
    CONSTRAINT [PK__producto__2475AD5C93B77CC3] PRIMARY KEY CLUSTERED ([id_producto_lote]),
    CONSTRAINT [UQ_lote_id_producto] UNIQUE NONCLUSTERED ([id_producto_lote], [id_producto]),
    CONSTRAINT [UQ_lote_producto_numero_presentacion] UNIQUE NONCLUSTERED ([id_producto], [numero_lote], [id_presentacion])
);

CREATE TABLE [dbo].[producto_kardex] (
    [id_producto_kardex] INT IDENTITY(1,1) NOT NULL,
    [id_producto] INT NOT NULL,
    [id_producto_lote] INT NULL,
    [cantidad_disponible] DECIMAL(14,3) NOT NULL CONSTRAINT [DF__producto___canti__03F0984C] DEFAULT ((0)),
    [cantidad_reservada] DECIMAL(14,3) NOT NULL CONSTRAINT [DF__producto___canti__04E4BC85] DEFAULT ((0)),
    [fecha_actualizacion] DATETIME2(0) NOT NULL CONSTRAINT [DF__producto___fecha__05D8E0BE] DEFAULT (sysdatetime()),
    CONSTRAINT [PK__producto__BF1060D231BFCDFE] PRIMARY KEY CLUSTERED ([id_producto_kardex]),
    CONSTRAINT [UQ_kardex_id_lote] UNIQUE NONCLUSTERED ([id_producto_kardex], [id_producto_lote]),
    CONSTRAINT [UQ_kardex_id_producto] UNIQUE NONCLUSTERED ([id_producto_kardex], [id_producto])
);

CREATE TABLE [dbo].[operacion] (
    [id_operacion] INT IDENTITY(1,1) NOT NULL,
    [codigo] NVARCHAR(35) NOT NULL,
    [descripcion] NVARCHAR(120) NOT NULL,
    [signo_stock] SMALLINT NOT NULL CONSTRAINT [DF__operacion__signo__0C85DE4D] DEFAULT ((0)),
    [genera_reserva] BIT NOT NULL CONSTRAINT [DF__operacion__gener__0D7A0286] DEFAULT ((0)),
    [requiere_comprobante] BIT NOT NULL CONSTRAINT [DF__operacion__requi__0E6E26BF] DEFAULT ((0)),
    [activo] BIT NOT NULL CONSTRAINT [DF__operacion__activ__0F624AF8] DEFAULT ((1)),
    CONSTRAINT [PK__operacio__AC60F426121261C9] PRIMARY KEY CLUSTERED ([id_operacion]),
    CONSTRAINT [UQ__operacio__40F9A206DA7B0FDD] UNIQUE NONCLUSTERED ([codigo])
);

CREATE TABLE [dbo].[metodo_pago] (
    [id_metodo_pago] INT IDENTITY(1,1) NOT NULL,
    [nombre] NVARCHAR(60) NOT NULL,
    [habilitado_web] BIT NOT NULL CONSTRAINT [DF__metodo_pa__habil__3D2915A8] DEFAULT ((0)),
    [habilitado_pos] BIT NOT NULL CONSTRAINT [DF__metodo_pa__habil__3E1D39E1] DEFAULT ((1)),
    [activo] BIT NOT NULL CONSTRAINT [DF__metodo_pa__activ__3F115E1A] DEFAULT ((1)),
    CONSTRAINT [PK__metodo_p__85BE0EBC069F9AF0] PRIMARY KEY CLUSTERED ([id_metodo_pago]),
    CONSTRAINT [UQ__metodo_p__72AFBCC626C0661E] UNIQUE NONCLUSTERED ([nombre])
);

CREATE TABLE [dbo].[sesion_caja] (
    [id_sesion_caja] INT IDENTITY(1,1) NOT NULL,
    [id_cajero] INT NOT NULL,
    [fecha_apertura] DATETIME2(0) NOT NULL CONSTRAINT [DF__sesion_ca__fecha__41EDCAC5] DEFAULT (sysdatetime()),
    [monto_inicial] DECIMAL(14,2) NOT NULL CONSTRAINT [DF__sesion_ca__monto__42E1EEFE] DEFAULT ((0)),
    [fecha_cierre] DATETIME2(0) NULL,
    [efectivo_contado] DECIMAL(14,2) NULL,
    [estado] NVARCHAR(20) NOT NULL CONSTRAINT [DF__sesion_ca__estad__43D61337] DEFAULT (N'ABIERTA'),
    [observaciones] NVARCHAR(MAX) NULL,
    CONSTRAINT [PK__sesion_c__D599DC8B88989AA0] PRIMARY KEY CLUSTERED ([id_sesion_caja])
);

CREATE TABLE [dbo].[movimiento] (
    [id_movimiento] INT IDENTITY(1,1) NOT NULL,
    [id_operacion] INT NOT NULL,
    [id_persona] INT NULL,
    [id_usuario] INT NOT NULL,
    [canal] NVARCHAR(20) NOT NULL CONSTRAINT [DF__movimient__canal__1332DBDC] DEFAULT (N'POS'),
    [codigo_documento] NVARCHAR(40) NULL,
    [tipo_comprobante] NVARCHAR(25) NULL,
    [serie] NVARCHAR(12) NULL,
    [numero_comprobante] NVARCHAR(40) NULL,
    [codigo_retiro] NVARCHAR(50) NULL,
    [fecha] DATETIME2(0) NOT NULL CONSTRAINT [DF__movimient__fecha__14270015] DEFAULT (sysdatetime()),
    [fecha_vencimiento] DATETIME2(0) NULL,
    [estado] NVARCHAR(35) NOT NULL CONSTRAINT [DF__movimient__estad__151B244E] DEFAULT (N'PENDIENTE'),
    [porcentaje_igv] DECIMAL(5,2) NOT NULL CONSTRAINT [DF__movimient__porce__160F4887] DEFAULT ((18.00)),
    [subtotal] DECIMAL(14,2) NOT NULL CONSTRAINT [DF__movimient__subto__17036CC0] DEFAULT ((0)),
    [descuento_productos] DECIMAL(14,2) NOT NULL CONSTRAINT [DF__movimient__descu__17F790F9] DEFAULT ((0)),
    [descuento_adicional] DECIMAL(14,2) NOT NULL CONSTRAINT [DF__movimient__descu__18EBB532] DEFAULT ((0)),
    [igv] DECIMAL(14,2) NOT NULL CONSTRAINT [DF__movimiento__igv__19DFD96B] DEFAULT ((0)),
    [total] DECIMAL(14,2) NOT NULL CONSTRAINT [DF__movimient__total__1AD3FDA4] DEFAULT ((0)),
    [motivo_descuento] NVARCHAR(300) NULL,
    [observaciones] NVARCHAR(MAX) NULL,
    CONSTRAINT [PK__movimien__2A071C24DB8201DB] PRIMARY KEY CLUSTERED ([id_movimiento])
);

CREATE TABLE [dbo].[movimiento_producto] (
    [id_movimiento] INT NOT NULL,
    [nro_linea] INT NOT NULL,
    [id_producto] INT NOT NULL,
    [id_presentacion] INT NOT NULL,
    [id_producto_lote] INT NULL,
    [id_producto_kardex] INT NULL,
    [cantidad] DECIMAL(14,3) NOT NULL,
    [precio_unitario] DECIMAL(14,2) NOT NULL,
    [descuento_unitario] DECIMAL(14,2) NOT NULL CONSTRAINT [DF__movimient__descu__2A164134] DEFAULT ((0)),
    [subtotal] DECIMAL(14,2) NOT NULL,
    [saldo_anterior] DECIMAL(14,3) NULL,
    [saldo_posterior] DECIMAL(14,3) NULL,
    CONSTRAINT [PK_mov_prod] PRIMARY KEY CLUSTERED ([id_movimiento], [nro_linea])
);

CREATE TABLE [dbo].[movimiento_dinero] (
    [id_movimiento_dinero] INT IDENTITY(1,1) NOT NULL,
    [id_movimiento] INT NULL,
    [id_metodo_pago] INT NOT NULL,
    [id_sesion_caja] INT NULL,
    [id_usuario] INT NOT NULL,
    [tipo_flujo] NVARCHAR(10) NOT NULL,
    [monto] DECIMAL(14,2) NOT NULL,
    [monto_recibido] DECIMAL(14,2) NULL,
    [vuelto] DECIMAL(14,2) NULL,
    [referencia_externa] NVARCHAR(120) NULL,
    [pasarela] NVARCHAR(60) NULL,
    [estado] NVARCHAR(25) NOT NULL CONSTRAINT [DF__movimient__estad__498EEC8D] DEFAULT (N'PENDIENTE'),
    [concepto] NVARCHAR(200) NULL,
    [fecha_registro] DATETIME2(0) NOT NULL CONSTRAINT [DF__movimient__fecha__4A8310C6] DEFAULT (sysdatetime()),
    [fecha_confirmacion] DATETIME2(0) NULL,
    CONSTRAINT [PK__movimien__DED525CA13349DB5] PRIMARY KEY CLUSTERED ([id_movimiento_dinero])
);

CREATE TABLE [dbo].[movimiento_referencia] (
    [id_movimiento] INT NOT NULL,
    [id_movimiento_referencia] INT NOT NULL,
    [tipo_relacion] NVARCHAR(35) NOT NULL,
    [fecha_vinculo] DATETIME2(0) NOT NULL CONSTRAINT [DF__movimient__fecha__245D67DE] DEFAULT (sysdatetime()),
    CONSTRAINT [PK_mov_ref] PRIMARY KEY CLUSTERED ([id_movimiento], [id_movimiento_referencia], [tipo_relacion])
);

CREATE TABLE [dbo].[producto_referencia] (
    [id_movimiento] INT NOT NULL,
    [id_producto_lote] INT NOT NULL,
    [id_producto_kardex] INT NOT NULL,
    [grupos_abiertos] DECIMAL(14,3) NOT NULL,
    [unidades_generadas] DECIMAL(14,3) NOT NULL,
    CONSTRAINT [PK_producto_referencia] PRIMARY KEY CLUSTERED ([id_movimiento], [id_producto_lote], [id_producto_kardex])
);

-- 02. Índices de búsqueda e índices únicos filtrados

CREATE NONCLUSTERED INDEX [IX_auditoria_config]
    ON [dbo].[auditoria_evento] ([modulo], [accion], [entidad], [id_auditoria] DESC);

CREATE NONCLUSTERED INDEX [IX_auditoria_entidad]
    ON [dbo].[auditoria_evento] ([id_entidad], [accion])
    WHERE ([id_entidad] IS NOT NULL);

CREATE UNIQUE NONCLUSTERED INDEX [UX_categoria_nombre]
    ON [dbo].[categoria] ([nombre]);

CREATE UNIQUE NONCLUSTERED INDEX [UX_mov_codigo]
    ON [dbo].[movimiento] ([codigo_documento])
    WHERE ([codigo_documento] IS NOT NULL);

CREATE UNIQUE NONCLUSTERED INDEX [UX_mov_retiro]
    ON [dbo].[movimiento] ([codigo_retiro])
    WHERE ([codigo_retiro] IS NOT NULL);

CREATE UNIQUE NONCLUSTERED INDEX [UX_comprobante]
    ON [dbo].[movimiento] ([tipo_comprobante], [serie], [numero_comprobante])
    WHERE ([tipo_comprobante] IS NOT NULL AND [serie] IS NOT NULL AND [numero_comprobante] IS NOT NULL);

CREATE NONCLUSTERED INDEX [IX_mov_op_fecha]
    ON [dbo].[movimiento] ([id_operacion], [fecha], [estado]);

CREATE NONCLUSTERED INDEX [IX_mov_persona]
    ON [dbo].[movimiento] ([id_persona], [id_operacion], [id_movimiento] DESC)
    WHERE ([id_persona] IS NOT NULL);

CREATE UNIQUE NONCLUSTERED INDEX [UX_tx_pasarela]
    ON [dbo].[movimiento_dinero] ([pasarela], [referencia_externa])
    WHERE ([pasarela] IS NOT NULL AND [referencia_externa] IS NOT NULL);

CREATE NONCLUSTERED INDEX [IX_tx_mov]
    ON [dbo].[movimiento_dinero] ([id_movimiento], [estado]);

CREATE NONCLUSTERED INDEX [IX_movprod_producto]
    ON [dbo].[movimiento_producto] ([id_producto], [id_movimiento]);

CREATE NONCLUSTERED INDEX [IX_movprod_lote]
    ON [dbo].[movimiento_producto] ([id_producto_lote], [id_movimiento])
    WHERE ([id_producto_lote] IS NOT NULL);

CREATE NONCLUSTERED INDEX [IX_movprod_kardex]
    ON [dbo].[movimiento_producto] ([id_producto_kardex], [id_movimiento])
    WHERE ([id_producto_kardex] IS NOT NULL);

CREATE NONCLUSTERED INDEX [IX_ref_padre]
    ON [dbo].[movimiento_referencia] ([id_movimiento_referencia], [tipo_relacion]);

CREATE UNIQUE NONCLUSTERED INDEX [UX_persona_doc]
    ON [dbo].[persona] ([tipo_documento], [numero_documento])
    WHERE ([tipo_documento] IS NOT NULL AND [numero_documento] IS NOT NULL);

CREATE NONCLUSTERED INDEX [IX_producto_categoria]
    ON [dbo].[producto] ([id_categoria], [activo]);

CREATE UNIQUE NONCLUSTERED INDEX [UX_kardex_lote]
    ON [dbo].[producto_kardex] ([id_producto_lote])
    WHERE ([id_producto_lote] IS NOT NULL);

CREATE UNIQUE NONCLUSTERED INDEX [UX_kardex_sin_lote]
    ON [dbo].[producto_kardex] ([id_producto])
    WHERE ([id_producto_lote] IS NULL);

CREATE NONCLUSTERED INDEX [IX_lote_fefo]
    ON [dbo].[producto_lote] ([id_producto], [fecha_vencimiento])
    INCLUDE ([cantidad_grupos], [cantidad_reservada]);

CREATE UNIQUE NONCLUSTERED INDEX [UX_presentacion_base]
    ON [dbo].[producto_presentacion] ([id_producto])
    WHERE ([es_base]=(1));

CREATE UNIQUE NONCLUSTERED INDEX [UX_presentacion_barras]
    ON [dbo].[producto_presentacion] ([codigo_barras])
    WHERE ([codigo_barras] IS NOT NULL);

CREATE UNIQUE NONCLUSTERED INDEX [UX_caja_unica]
    ON [dbo].[sesion_caja] ([id_cajero])
    WHERE ([estado]=N'ABIERTA');

CREATE NONCLUSTERED INDEX [IX_sesion_caja_cajero]
    ON [dbo].[sesion_caja] ([id_cajero], [estado], [id_sesion_caja] DESC);

-- 03. Reglas de validación

ALTER TABLE [dbo].[cliente] WITH CHECK ADD CONSTRAINT [CK_cliente_tipo]
    CHECK ([tipo_cliente]=N'CLINICA' OR [tipo_cliente]=N'MAYORISTA' OR [tipo_cliente]=N'MINORISTA');

ALTER TABLE [dbo].[configuracion_sistema] WITH CHECK ADD CONSTRAINT [CK_conf_dias]
    CHECK ([dias_alerta_vencimiento]>=(0));

ALTER TABLE [dbo].[configuracion_sistema] WITH CHECK ADD CONSTRAINT [CK_conf_id]
    CHECK ([id_configuracion]=(1));

ALTER TABLE [dbo].[configuracion_sistema] WITH CHECK ADD CONSTRAINT [CK_conf_igv]
    CHECK ([porcentaje_igv]>=(0) AND [porcentaje_igv]<=(100));

ALTER TABLE [dbo].[movimiento] WITH CHECK ADD CONSTRAINT [CK_mov_canal]
    CHECK ([canal]=N'ALMACEN' OR [canal]=N'COMERCIAL' OR [canal]=N'WEB' OR [canal]=N'POS');

ALTER TABLE [dbo].[movimiento] WITH CHECK ADD CONSTRAINT [CK_mov_comp]
    CHECK ([tipo_comprobante] IS NULL OR ([tipo_comprobante]=N'GUIA' OR [tipo_comprobante]=N'NOTA_CREDITO' OR [tipo_comprobante]=N'NOTA_VENTA' OR [tipo_comprobante]=N'FACTURA' OR [tipo_comprobante]=N'BOLETA'));

ALTER TABLE [dbo].[movimiento] WITH CHECK ADD CONSTRAINT [CK_mov_comp_num]
    CHECK ([tipo_comprobante] IS NULL OR [numero_comprobante] IS NOT NULL);

ALTER TABLE [dbo].[movimiento] WITH CHECK ADD CONSTRAINT [CK_mov_estado]
    CHECK ([estado]=N'REGISTRADA' OR [estado]=N'RECIBIDO' OR [estado]=N'DEMO' OR [estado]=N'CONFIRMADO' OR [estado]=N'APROBADA' OR [estado]=N'AUTORIZADA' OR [estado]=N'PROPUESTA' OR [estado]=N'PAGADA' OR [estado]=N'CANCELADO' OR [estado]=N'ENTREGADO' OR [estado]=N'PAGADO' OR [estado]=N'PAGADO_POR_PREPARAR' OR [estado]=N'PREPARADO' OR [estado]=N'VENCIDA' OR [estado]=N'CANCELADA' OR [estado]=N'RECHAZADA' OR [estado]=N'ACEPTADA' OR [estado]=N'OFERTADA' OR [estado]=N'EN_REVISION' OR [estado]=N'DEVUELTA' OR [estado]=N'PENDIENTE');

ALTER TABLE [dbo].[movimiento] WITH CHECK ADD CONSTRAINT [CK_mov_montos]
    CHECK ([subtotal]>=(0) AND [descuento_productos]>=(0) AND [descuento_adicional]>=(0) AND [igv]>=(0) AND [total]>=(0) AND ([porcentaje_igv]>=(0) AND [porcentaje_igv]<=(100)));

ALTER TABLE [dbo].[movimiento_dinero] WITH CHECK ADD CONSTRAINT [CK_tx_estado]
    CHECK ([estado]=N'ANULADO' OR [estado]=N'CONFIRMADO' OR [estado]=N'PENDIENTE');

ALTER TABLE [dbo].[movimiento_dinero] WITH CHECK ADD CONSTRAINT [CK_tx_flujo]
    CHECK ([tipo_flujo]=N'EGRESO' OR [tipo_flujo]=N'INGRESO');

ALTER TABLE [dbo].[movimiento_dinero] WITH CHECK ADD CONSTRAINT [CK_tx_monto]
    CHECK ([monto]>(0) AND ([monto_recibido] IS NULL OR [monto_recibido]>=[monto]) AND ([vuelto] IS NULL OR [vuelto]>=(0)));

ALTER TABLE [dbo].[movimiento_producto] WITH CHECK ADD CONSTRAINT [CK_mov_prod_cantidad]
    CHECK ([cantidad]>(0));

ALTER TABLE [dbo].[movimiento_producto] WITH CHECK ADD CONSTRAINT [CK_mov_prod_fuente]
    CHECK ([id_producto_lote] IS NULL OR [id_producto_kardex] IS NULL);

ALTER TABLE [dbo].[movimiento_producto] WITH CHECK ADD CONSTRAINT [CK_mov_prod_linea]
    CHECK ([nro_linea]>(0));

ALTER TABLE [dbo].[movimiento_producto] WITH CHECK ADD CONSTRAINT [CK_mov_prod_montos]
    CHECK ([precio_unitario]>=(0) AND [descuento_unitario]>=(0) AND [descuento_unitario]<=[precio_unitario] AND [subtotal]>=(0));

ALTER TABLE [dbo].[movimiento_producto] WITH CHECK ADD CONSTRAINT [CK_mov_prod_saldo]
    CHECK (([saldo_anterior] IS NULL OR [saldo_anterior]>=(0)) AND ([saldo_posterior] IS NULL OR [saldo_posterior]>=(0)));

ALTER TABLE [dbo].[movimiento_referencia] WITH CHECK ADD CONSTRAINT [CK_mov_ref_distintos]
    CHECK ([id_movimiento]<>[id_movimiento_referencia]);

ALTER TABLE [dbo].[operacion] WITH CHECK ADD CONSTRAINT [CK_operacion_signo]
    CHECK ([signo_stock]=(1) OR [signo_stock]=(0) OR [signo_stock]=(-1));

ALTER TABLE [dbo].[persona] WITH CHECK ADD CONSTRAINT [CK_persona_campos]
    CHECK ([tipo_persona]=N'NATURAL' AND nullif(Trim([nombres]),N'') IS NOT NULL AND [razon_social] IS NULL AND ([tipo_documento] IS NULL OR nullif(Trim([apellidos]),N'') IS NOT NULL) OR [tipo_persona]=N'JURIDICA' AND nullif(Trim([razon_social]),N'') IS NOT NULL AND [nombres] IS NULL AND [apellidos] IS NULL);

ALTER TABLE [dbo].[persona] WITH CHECK ADD CONSTRAINT [CK_persona_documento]
    CHECK ([tipo_documento] IS NULL AND [numero_documento] IS NULL OR [tipo_documento] IS NOT NULL AND [numero_documento] IS NOT NULL AND ([tipo_documento]=N'RUC' AND datalength([numero_documento])=(22) AND NOT ([numero_documento]) collate Latin1_General_100_BIN2 like N'%[^0-9]%' AND ([tipo_persona]=N'NATURAL' AND (left([numero_documento],(2))=N'17' OR left([numero_documento],(2))=N'15' OR left([numero_documento],(2))=N'10') OR [tipo_persona]=N'JURIDICA' AND left([numero_documento],(2))=N'20') OR [tipo_persona]=N'NATURAL' AND [tipo_documento]=N'DNI' AND datalength([numero_documento])=(16) AND NOT ([numero_documento]) collate Latin1_General_100_BIN2 like N'%[^0-9]%' OR [tipo_persona]=N'NATURAL' AND ([tipo_documento]=N'PASAPORTE' OR [tipo_documento]=N'CE') AND len([numero_documento])>(0) AND NOT ([numero_documento]) collate Latin1_General_100_BIN2 like N'%[^A-Z0-9-]%' AND NOT [numero_documento] like N'-%' AND NOT [numero_documento] like N'%-' AND NOT [numero_documento] like N'%--%'));

ALTER TABLE [dbo].[persona] WITH CHECK ADD CONSTRAINT [CK_persona_empresa_ruc]
    CHECK ([tipo_persona]<>N'JURIDICA' OR [tipo_documento] IS NOT NULL AND [tipo_documento]=N'RUC' AND [numero_documento] IS NOT NULL);

ALTER TABLE [dbo].[persona] WITH CHECK ADD CONSTRAINT [CK_persona_identidad]
    CHECK ([tipo_persona]=N'NATURAL' AND [nombres] IS NOT NULL OR [tipo_persona]=N'JURIDICA' AND [razon_social] IS NOT NULL);

ALTER TABLE [dbo].[persona] WITH CHECK ADD CONSTRAINT [CK_persona_tipo]
    CHECK ([tipo_persona]=N'JURIDICA' OR [tipo_persona]=N'NATURAL');

ALTER TABLE [dbo].[producto] WITH CHECK ADD CONSTRAINT [CK_producto_costo]
    CHECK ([costo_compra_referencial] IS NULL OR [costo_compra_referencial]>=(0));

ALTER TABLE [dbo].[producto] WITH CHECK ADD CONSTRAINT [CK_producto_stockmin]
    CHECK ([stock_minimo_unidades]>=(0));

ALTER TABLE [dbo].[producto_kardex] WITH CHECK ADD CONSTRAINT [CK_kardex_saldos]
    CHECK ([cantidad_disponible]>=(0) AND [cantidad_reservada]>=(0) AND [cantidad_reservada]<=[cantidad_disponible]);

ALTER TABLE [dbo].[producto_lote] WITH CHECK ADD CONSTRAINT [CK_lote_fechas]
    CHECK ([fecha_fabricacion] IS NULL OR [fecha_vencimiento] IS NULL OR [fecha_vencimiento]>=[fecha_fabricacion]);

ALTER TABLE [dbo].[producto_lote] WITH CHECK ADD CONSTRAINT [CK_lote_saldos]
    CHECK ([cantidad_grupos]>=(0) AND [cantidad_reservada]>=(0) AND [cantidad_reservada]<=[cantidad_grupos]);

ALTER TABLE [dbo].[producto_presentacion] WITH CHECK ADD CONSTRAINT [CK_presentacion_base]
    CHECK ([es_base]=(0) OR [factor_unidades]=(1));

ALTER TABLE [dbo].[producto_presentacion] WITH CHECK ADD CONSTRAINT [CK_presentacion_factor]
    CHECK ([factor_unidades]>(0));

ALTER TABLE [dbo].[producto_presentacion] WITH CHECK ADD CONSTRAINT [CK_presentacion_precio]
    CHECK ([precio_venta]>=(0));

ALTER TABLE [dbo].[producto_referencia] WITH CHECK ADD CONSTRAINT [CK_prod_ref_cant]
    CHECK ([grupos_abiertos]>(0) AND [unidades_generadas]>(0));

ALTER TABLE [dbo].[rol] WITH CHECK ADD CONSTRAINT [CK_rol_descuento]
    CHECK ([descuento_maximo_pct]>=(0) AND [descuento_maximo_pct]<=(100));

ALTER TABLE [dbo].[sesion_caja] WITH CHECK ADD CONSTRAINT [CK_caja_estado]
    CHECK ([estado]=N'CERRADA' OR [estado]=N'ABIERTA');

ALTER TABLE [dbo].[sesion_caja] WITH CHECK ADD CONSTRAINT [CK_caja_montos]
    CHECK ([monto_inicial]>=(0) AND ([efectivo_contado] IS NULL OR [efectivo_contado]>=(0)));

-- 04. Relaciones entre tablas

ALTER TABLE [dbo].[auditoria_evento] WITH CHECK ADD CONSTRAINT [FK_aud_usuario]
    FOREIGN KEY ([id_usuario]) REFERENCES [dbo].[usuario] ([id_persona]) ON DELETE SET NULL;

ALTER TABLE [dbo].[sesion_caja] WITH CHECK ADD CONSTRAINT [FK_caja_cajero]
    FOREIGN KEY ([id_cajero]) REFERENCES [dbo].[usuario] ([id_persona]);

ALTER TABLE [dbo].[cliente] WITH CHECK ADD CONSTRAINT [FK_cliente_persona]
    FOREIGN KEY ([id_persona]) REFERENCES [dbo].[persona] ([id_persona]);

ALTER TABLE [dbo].[configuracion_sistema] WITH CHECK ADD CONSTRAINT [FK_conf_usuario]
    FOREIGN KEY ([id_usuario_actualizacion]) REFERENCES [dbo].[usuario] ([id_persona]);

ALTER TABLE [dbo].[producto_kardex] WITH CHECK ADD CONSTRAINT [FK_kardex_lote_producto]
    FOREIGN KEY ([id_producto_lote], [id_producto]) REFERENCES [dbo].[producto_lote] ([id_producto_lote], [id_producto]);

ALTER TABLE [dbo].[producto_kardex] WITH CHECK ADD CONSTRAINT [FK_kardex_producto]
    FOREIGN KEY ([id_producto]) REFERENCES [dbo].[producto] ([id_producto]);

ALTER TABLE [dbo].[producto_lote] WITH CHECK ADD CONSTRAINT [FK_lote_presentacion_producto]
    FOREIGN KEY ([id_presentacion], [id_producto]) REFERENCES [dbo].[producto_presentacion] ([id_presentacion], [id_producto]);

ALTER TABLE [dbo].[producto_lote] WITH CHECK ADD CONSTRAINT [FK_lote_producto]
    FOREIGN KEY ([id_producto]) REFERENCES [dbo].[producto] ([id_producto]);

ALTER TABLE [dbo].[movimiento] WITH CHECK ADD CONSTRAINT [FK_mov_operacion]
    FOREIGN KEY ([id_operacion]) REFERENCES [dbo].[operacion] ([id_operacion]);

ALTER TABLE [dbo].[movimiento] WITH CHECK ADD CONSTRAINT [FK_mov_persona]
    FOREIGN KEY ([id_persona]) REFERENCES [dbo].[persona] ([id_persona]);

ALTER TABLE [dbo].[movimiento_producto] WITH CHECK ADD CONSTRAINT [FK_mov_prod_kardex]
    FOREIGN KEY ([id_producto_kardex], [id_producto]) REFERENCES [dbo].[producto_kardex] ([id_producto_kardex], [id_producto]);

ALTER TABLE [dbo].[movimiento_producto] WITH CHECK ADD CONSTRAINT [FK_mov_prod_lote]
    FOREIGN KEY ([id_producto_lote], [id_producto]) REFERENCES [dbo].[producto_lote] ([id_producto_lote], [id_producto]);

ALTER TABLE [dbo].[movimiento_producto] WITH CHECK ADD CONSTRAINT [FK_mov_prod_mov]
    FOREIGN KEY ([id_movimiento]) REFERENCES [dbo].[movimiento] ([id_movimiento]);

ALTER TABLE [dbo].[movimiento_producto] WITH CHECK ADD CONSTRAINT [FK_mov_prod_pres]
    FOREIGN KEY ([id_presentacion], [id_producto]) REFERENCES [dbo].[producto_presentacion] ([id_presentacion], [id_producto]);

ALTER TABLE [dbo].[movimiento_producto] WITH CHECK ADD CONSTRAINT [FK_mov_prod_prod]
    FOREIGN KEY ([id_producto]) REFERENCES [dbo].[producto] ([id_producto]);

ALTER TABLE [dbo].[movimiento_referencia] WITH CHECK ADD CONSTRAINT [FK_mov_ref_hijo]
    FOREIGN KEY ([id_movimiento]) REFERENCES [dbo].[movimiento] ([id_movimiento]);

ALTER TABLE [dbo].[movimiento_referencia] WITH CHECK ADD CONSTRAINT [FK_mov_ref_padre]
    FOREIGN KEY ([id_movimiento_referencia]) REFERENCES [dbo].[movimiento] ([id_movimiento]);

ALTER TABLE [dbo].[movimiento] WITH CHECK ADD CONSTRAINT [FK_mov_usuario]
    FOREIGN KEY ([id_usuario]) REFERENCES [dbo].[usuario] ([id_persona]);

ALTER TABLE [dbo].[producto_presentacion] WITH CHECK ADD CONSTRAINT [FK_presentacion_producto]
    FOREIGN KEY ([id_producto]) REFERENCES [dbo].[producto] ([id_producto]);

ALTER TABLE [dbo].[producto_referencia] WITH CHECK ADD CONSTRAINT [FK_prod_ref_kardex_lote]
    FOREIGN KEY ([id_producto_kardex], [id_producto_lote]) REFERENCES [dbo].[producto_kardex] ([id_producto_kardex], [id_producto_lote]);

ALTER TABLE [dbo].[producto_referencia] WITH CHECK ADD CONSTRAINT [FK_prod_ref_lote]
    FOREIGN KEY ([id_producto_lote]) REFERENCES [dbo].[producto_lote] ([id_producto_lote]);

ALTER TABLE [dbo].[producto_referencia] WITH CHECK ADD CONSTRAINT [FK_prod_ref_mov]
    FOREIGN KEY ([id_movimiento]) REFERENCES [dbo].[movimiento] ([id_movimiento]);

ALTER TABLE [dbo].[producto] WITH CHECK ADD CONSTRAINT [FK_producto_categoria]
    FOREIGN KEY ([id_categoria]) REFERENCES [dbo].[categoria] ([id_categoria]);

ALTER TABLE [dbo].[producto] WITH CHECK ADD CONSTRAINT [FK_producto_marca]
    FOREIGN KEY ([id_marca]) REFERENCES [dbo].[marca] ([id_marca]);

ALTER TABLE [dbo].[proveedor] WITH CHECK ADD CONSTRAINT [FK_proveedor_persona]
    FOREIGN KEY ([id_persona]) REFERENCES [dbo].[persona] ([id_persona]);

ALTER TABLE [dbo].[movimiento_dinero] WITH CHECK ADD CONSTRAINT [FK_tx_caja]
    FOREIGN KEY ([id_sesion_caja]) REFERENCES [dbo].[sesion_caja] ([id_sesion_caja]);

ALTER TABLE [dbo].[movimiento_dinero] WITH CHECK ADD CONSTRAINT [FK_tx_metodo]
    FOREIGN KEY ([id_metodo_pago]) REFERENCES [dbo].[metodo_pago] ([id_metodo_pago]);

ALTER TABLE [dbo].[movimiento_dinero] WITH CHECK ADD CONSTRAINT [FK_tx_mov]
    FOREIGN KEY ([id_movimiento]) REFERENCES [dbo].[movimiento] ([id_movimiento]);

ALTER TABLE [dbo].[movimiento_dinero] WITH CHECK ADD CONSTRAINT [FK_tx_usuario]
    FOREIGN KEY ([id_usuario]) REFERENCES [dbo].[usuario] ([id_persona]);

ALTER TABLE [dbo].[usuario] WITH CHECK ADD CONSTRAINT [FK_usuario_persona]
    FOREIGN KEY ([id_persona]) REFERENCES [dbo].[persona] ([id_persona]);

ALTER TABLE [dbo].[usuario_rol] WITH CHECK ADD CONSTRAINT [FK_usuario_rol_rol]
    FOREIGN KEY ([id_rol]) REFERENCES [dbo].[rol] ([id_rol]);

ALTER TABLE [dbo].[usuario_rol] WITH CHECK ADD CONSTRAINT [FK_usuario_rol_usuario]
    FOREIGN KEY ([id_persona]) REFERENCES [dbo].[usuario] ([id_persona]);

-- 05. Roles, operaciones y medios de pago
IF NOT EXISTS (
    SELECT 1 FROM rol
    WHERE nombre = N'ADMINISTRADOR'
)
BEGIN
    INSERT INTO rol (
        nombre,
        descripcion,
        descuento_maximo_pct
    )
    VALUES (
        N'ADMINISTRADOR',
        N'Gestion general y autorizaciones',
        100
    );
END;

IF NOT EXISTS (
    SELECT 1 FROM rol
    WHERE nombre = N'ASESOR_COMERCIAL'
)
BEGIN
    INSERT INTO rol (
        nombre,
        descripcion,
        descuento_maximo_pct
    )
    VALUES (
        N'ASESOR_COMERCIAL',
        N'Clientes y cotizaciones',
        10
    );
END;

IF NOT EXISTS (
    SELECT 1 FROM rol
    WHERE nombre = N'CAJERO'
)
BEGIN
    INSERT INTO rol (
        nombre,
        descripcion,
        descuento_maximo_pct
    )
    VALUES (
        N'CAJERO',
        N'Ventas, cobros y caja',
        0
    );
END;

IF NOT EXISTS (
    SELECT 1 FROM rol
    WHERE nombre = N'ALMACENERO'
)
BEGIN
    INSERT INTO rol (
        nombre,
        descripcion,
        descuento_maximo_pct
    )
    VALUES (
        N'ALMACENERO',
        N'Recepcion, cajas, lotes y preparacion',
        0
    );
END;

IF NOT EXISTS (
    SELECT 1 FROM rol
    WHERE nombre = N'CLIENTE'
)
BEGIN
    INSERT INTO rol (
        nombre,
        descripcion,
        descuento_maximo_pct
    )
    VALUES (
        N'CLIENTE',
        N'Catalogo, carrito y pedidos propios',
        0
    );
END;

IF NOT EXISTS (SELECT 1 FROM operacion WHERE codigo = N'COTIZACION')
    INSERT INTO operacion (codigo, descripcion, signo_stock, genera_reserva, requiere_comprobante)
    VALUES (N'COTIZACION', N'Cotizacion comercial', 0, 0, 0);

IF NOT EXISTS (SELECT 1 FROM operacion WHERE codigo = N'APROBACION')
    INSERT INTO operacion (codigo, descripcion, signo_stock, genera_reserva, requiere_comprobante)
    VALUES (N'APROBACION', N'Aprobacion de cotizacion/descuento', 0, 0, 0);

IF NOT EXISTS (SELECT 1 FROM operacion WHERE codigo = N'PEDIDO')
    INSERT INTO operacion (codigo, descripcion, signo_stock, genera_reserva, requiere_comprobante)
    VALUES (N'PEDIDO', N'Pedido para retiro', 0, 1, 0);

IF NOT EXISTS (SELECT 1 FROM operacion WHERE codigo = N'PREPARACION')
    INSERT INTO operacion (codigo, descripcion, signo_stock, genera_reserva, requiere_comprobante)
    VALUES (N'PREPARACION', N'Preparacion de pedido', 0, 0, 0);

IF NOT EXISTS (SELECT 1 FROM operacion WHERE codigo = N'VENTA')
    INSERT INTO operacion (codigo, descripcion, signo_stock, genera_reserva, requiere_comprobante)
    VALUES (N'VENTA', N'Venta registrada', 0, 0, 1);

IF NOT EXISTS (SELECT 1 FROM operacion WHERE codigo = N'COMPRA')
    INSERT INTO operacion (codigo, descripcion, signo_stock, genera_reserva, requiere_comprobante)
    VALUES (N'COMPRA', N'Compra a proveedor', 0, 0, 0);

IF NOT EXISTS (SELECT 1 FROM operacion WHERE codigo = N'RECEPCION')
    INSERT INTO operacion (codigo, descripcion, signo_stock, genera_reserva, requiere_comprobante)
    VALUES (N'RECEPCION', N'Recepcion de mercaderia', 1, 0, 0);

IF NOT EXISTS (SELECT 1 FROM operacion WHERE codigo = N'ENTREGA')
    INSERT INTO operacion (codigo, descripcion, signo_stock, genera_reserva, requiere_comprobante)
    VALUES (N'ENTREGA', N'Entrega de pedido o venta', -1, 0, 0);

IF NOT EXISTS (SELECT 1 FROM operacion WHERE codigo = N'APERTURA_CAJA')
    INSERT INTO operacion (codigo, descripcion, signo_stock, genera_reserva, requiere_comprobante)
    VALUES (N'APERTURA_CAJA', N'Conversion de cajas a unidades', 0, 0, 0);

IF NOT EXISTS (SELECT 1 FROM operacion WHERE codigo = N'PAGO')
    INSERT INTO operacion (codigo, descripcion, signo_stock, genera_reserva, requiere_comprobante)
    VALUES (N'PAGO', N'Cobro o pago asociado a documento', 0, 0, 0);

IF NOT EXISTS (SELECT 1 FROM operacion WHERE codigo = N'CARRITO')
    INSERT INTO operacion (codigo, descripcion, signo_stock, genera_reserva, requiere_comprobante)
    VALUES (N'CARRITO', N'Carrito web', 0, 0, 0);

IF NOT EXISTS (SELECT 1 FROM operacion WHERE codigo = N'AJUSTE_ENTRADA')
    INSERT INTO operacion (codigo, descripcion, signo_stock, genera_reserva, requiere_comprobante)
    VALUES (N'AJUSTE_ENTRADA', N'Ajuste fisico de entrada', 1, 0, 0);

IF NOT EXISTS (SELECT 1 FROM operacion WHERE codigo = N'AJUSTE_SALIDA')
    INSERT INTO operacion (codigo, descripcion, signo_stock, genera_reserva, requiere_comprobante)
    VALUES (N'AJUSTE_SALIDA', N'Ajuste fisico de salida', -1, 0, 0);

IF NOT EXISTS (SELECT 1 FROM operacion WHERE codigo = N'MERMA')
    INSERT INTO operacion (codigo, descripcion, signo_stock, genera_reserva, requiere_comprobante)
    VALUES (N'MERMA', N'Baja por merma o vencimiento', -1, 0, 0);

IF NOT EXISTS (SELECT 1 FROM operacion WHERE codigo = N'DEVOLUCION_CLIENTE')
    INSERT INTO operacion (codigo, descripcion, signo_stock, genera_reserva, requiere_comprobante)
    VALUES (N'DEVOLUCION_CLIENTE', N'Devolucion fisica de cliente', 1, 0, 0);

IF NOT EXISTS (
    SELECT 1 FROM metodo_pago
    WHERE nombre = N'EFECTIVO'
)
    INSERT INTO metodo_pago (
        nombre,
        habilitado_web,
        habilitado_pos,
        activo
    )
    VALUES (N'EFECTIVO', 0, 1, 1);

IF NOT EXISTS (
    SELECT 1 FROM metodo_pago
    WHERE nombre = N'TARJETA'
)
    INSERT INTO metodo_pago (
        nombre,
        habilitado_web,
        habilitado_pos,
        activo
    )
    VALUES (N'TARJETA', 1, 1, 1);

IF NOT EXISTS (
    SELECT 1 FROM metodo_pago
    WHERE nombre = N'YAPE_PLIN'
)
    INSERT INTO metodo_pago (
        nombre,
        habilitado_web,
        habilitado_pos,
        activo
    )
    VALUES (N'YAPE_PLIN', 1, 1, 1);

IF NOT EXISTS (
    SELECT 1 FROM metodo_pago
    WHERE nombre = N'TRANSFERENCIA'
)
    INSERT INTO metodo_pago (
        nombre,
        habilitado_web,
        habilitado_pos,
        activo
    )
    VALUES (N'TRANSFERENCIA', 0, 1, 1);

-- 06. Catálogo y saldos de apertura
-- Las existencias iniciales se cargan por lote antes de registrar al primer
-- usuario. Las recepciones posteriores se registran desde Almacén.
DECLARE @catalogo TABLE(codigo nvarchar(30),nombre nvarchar(160),categoria nvarchar(50),descripcion nvarchar(255),imagen nvarchar(40),precio decimal(10,2),cantidad int,factor int,precioCaja decimal(10,2),cajas int,minimo int,lote nvarchar(30),vence date);
INSERT INTO @catalogo VALUES
(N'DG-001',N'Estetoscopio de doble campana',N'Diagnóstico',N'Acabado en acero y tubo flexible azul marino.',N'estetoscopio',89.90,14,0,0,0,4,'EC-26104',NULL),
(N'PR-001',N'Guantes de nitrilo',N'Protección',N'Azules, talla M, sin polvo. Venta por guante o caja.',N'guantes',0.40,35,100,25,120,300,'GN-260819','20290930'),
(N'DG-002',N'Oxímetro de pulso',N'Diagnóstico',N'De dedo, con pantalla digital y correa de transporte.',N'oximetro',65.00,18,0,0,0,5,'OX-26127',NULL),
(N'CU-001',N'Gasa estéril de 10 × 10 cm',N'Curación',N'Sobre individual de algodón de ocho capas.',N'gasa',1.20,36,50,48,12,80,'GS-26072','20290228'),
(N'PR-002',N'Mascarilla quirúrgica',N'Protección',N'Tres capas, ajuste nasal y elásticos laterales.',N'mascarilla',0.50,28,50,16.90,45,150,'MQ-26096','20281130'),
(N'DG-003',N'Tensiómetro digital de brazo',N'Diagnóstico',N'Brazalete ajustable de 22 a 32 cm y pantalla LCD.',N'tensiometro',159.90,4,0,0,0,5,'TA-26110',NULL),
(N'CU-002',N'Cinta microporosa',N'Curación',N'Rollo de papel blanco de 2.5 cm × 9.1 m.',N'cinta',5.50,15,12,56.40,8,24,'CM-26041','20280630'),
(N'LA-001',N'Frasco recolector estéril',N'Laboratorio',N'Envase de 100 ml con tapa rosca y escala graduada.',N'frasco',1.50,42,50,55,9,60,'FR-26071','20290831'),
(N'PR-003',N'Gorro descartable',N'Protección',N'Tipo acordeón, color celeste y borde elástico.',N'gorro',0.35,20,100,24,6,100,'GD-26102','20291031'),
(N'DG-004',N'Termómetro digital',N'Diagnóstico',N'Punta flexible, pantalla LCD y estuche individual.',N'termometro',17.90,8,12,179,2,10,'TD-26088',NULL),
(N'LA-002',N'Tubo de extracción al vacío',N'Laboratorio',N'Capacidad de 4 ml con tapa lila y EDTA K2.',N'tubo',1.10,10,100,84,1,120,'TE-26116','20271231'),
(N'CU-003',N'Venda elástica de 10 cm',N'Curación',N'Rollo de tejido elástico de 4.5 m con sujetadores.',N'venda',6.90,22,12,68,5,30,'VE-26053','20290831');
INSERT INTO @catalogo VALUES
(N'CO-001',N'Bajalenguas de madera',N'Consultorio',N'Paleta de madera lisa de 15 cm con bordes redondeados.',N'bajalenguas',0.25,65,100,18.9,9,100,N'BL-26121',N'20291231'),
(N'CO-002',N'Cinta métrica retráctil',N'Consultorio',N'Cinta flexible de 150 cm con botón de retorno.',N'metrica',9.9,28,12,99,3,12,N'MT-26118',NULL),
(N'CO-003',N'Papel para camilla',N'Consultorio',N'Rollo de papel blanco de 50 cm de ancho y 50 m de largo.',N'camilla',18.9,16,6,99,7,10,N'PC-26102',NULL),
(N'CO-004',N'Riñonera de acero inoxidable',N'Consultorio',N'Bandeja de 20 cm con borde redondeado y acabado pulido.',N'rinonera',29.9,15,0,0,0,4,N'RI-26094',NULL),
(N'HI-001',N'Alcohol en gel de 500 ml',N'Higiene',N'Frasco de 500 ml con dispensador y tapa de seguridad.',N'gel',12.9,26,12,129,6,24,N'AG-26108',N'20290831'),
(N'HI-002',N'Jabón líquido de 1 litro',N'Higiene',N'Envase de un litro con válvula dosificadora. Sin fragancia.',N'jabon',16.5,19,6,87,4,12,N'JL-26114',N'20291031'),
(N'HI-003',N'Toallas de papel interfoliadas',N'Higiene',N'Paquete de 200 hojas blancas de doble capa.',N'toallas',8.9,24,12,89,5,18,N'TP-26096',NULL),
(N'HI-004',N'Paños de limpieza multiuso',N'Higiene',N'Paquete de 10 paños azules de 30 × 35 cm.',N'panos',7.5,30,12,78,3,15,N'PL-26103',NULL),
(N'MO-001',N'Bastón regulable de aluminio',N'Movilidad',N'Mango curvo, altura regulable y base de caucho.',N'baston',42.9,12,0,0,0,3,N'BA-26101',NULL),
(N'MO-002',N'Andador plegable',N'Movilidad',N'Estructura de aluminio, cuatro apoyos y empuñaduras de espuma.',N'andador',169,7,0,0,0,2,N'AN-26109',NULL),
(N'MO-003',N'Silla de ruedas plegable',N'Movilidad',N'Asiento de 46 cm, apoyabrazos acolchados y reposapiés abatibles.',N'silla',489,5,0,0,0,2,N'SR-26122',NULL),
(N'MO-004',N'Muleta de antebrazo',N'Movilidad',N'Apoyo de antebrazo abierto y tubo telescópico. Venta individual.',N'muleta',64.5,13,0,0,0,4,N'MA-26105',NULL),
(N'RH-001',N'Banda elástica de resistencia',N'Rehabilitación',N'Banda plana de 1.5 m, resistencia media y color turquesa.',N'banda',21.9,18,6,114,2,8,N'BE-26117',NULL),
(N'RH-002',N'Pelota de ejercicio para mano',N'Rehabilitación',N'Pelota texturizada de 7 cm, de material flexible.',N'pelota',12,22,12,119.9,3,12,N'PM-26112',NULL),
(N'RH-003',N'Compresa de gel reutilizable',N'Rehabilitación',N'Bolsa flexible de gel de 13 × 26 cm con funda de tela.',N'compresa',19.9,25,6,102,4,10,N'CG-26110',N'20291130'),
(N'RH-004',N'Mancuerna de 1 kg',N'Rehabilitación',N'Mancuerna hexagonal con recubrimiento de neopreno. Venta individual.',N'mancuerna',18.5,20,0,0,0,6,N'MN-26123',NULL),
(N'CP-001',N'Pastillero semanal',N'Cuidado personal',N'Siete compartimentos con tapa individual y días en español.',N'pastillero',8.5,24,12,84,5,12,N'PS-26106',NULL),
(N'CP-002',N'Bolsa de agua caliente',N'Cuidado personal',N'Bolsa de caucho de 2 litros con tapón de rosca y relieve acanalado.',N'bolsa',24.9,12,0,0,0,4,N'BC-26098',NULL),
(N'CP-003',N'Balanza digital de vidrio',N'Cuidado personal',N'Superficie de vidrio templado, pantalla LCD y escala de hasta 180 kg.',N'balanza',59.9,11,0,0,0,3,N'BD-26113',NULL),
(N'CP-004',N'Cepillo dental suave',N'Cuidado personal',N'Cabezal compacto con cerdas suaves y mango antideslizante.',N'cepillo',4.9,36,12,48,6,18,N'CD-26115',NULL),
(N'CU-004',N'Apósito adhesivo estéril',N'Curación',N'Sobre individual de 6 × 7 cm con almohadilla central.',N'aposito',1.9,40,25,39,8,40,N'AP-26116',N'20291231'),
(N'PR-004',N'Lentes de protección',N'Protección',N'Lentes transparentes con patillas azules y protección lateral.',N'lentes',13.9,23,12,144,3,12,N'LP-26120',NULL),
(N'LA-003',N'Gradilla para 12 tubos',N'Laboratorio',N'Soporte de polipropileno de dos filas con doce posiciones.',N'gradilla',19.5,14,0,0,0,4,N'GR-26119',NULL),
(N'LA-004',N'Vaso de precipitados de 250 ml',N'Laboratorio',N'Vaso graduado de vidrio con pico vertedor y base plana.',N'vaso',12.5,18,6,66,4,10,N'VP-26107',NULL);

INSERT INTO categoria(nombre) SELECT DISTINCT categoria FROM @catalogo c WHERE NOT EXISTS(SELECT 1 FROM categoria WHERE nombre=c.categoria);
INSERT INTO producto(id_categoria,codigo_producto,nombre,descripcion,imagen_url,stock_minimo_unidades,controla_vencimiento)
SELECT (SELECT TOP 1 id_categoria FROM categoria WHERE nombre=c.categoria AND activo=1 ORDER BY id_categoria),c.codigo,c.nombre,c.descripcion,CONCAT('assets/productos/',c.imagen,'.svg'),c.minimo,IIF(c.vence IS NULL,0,1) FROM @catalogo c;
INSERT INTO producto_presentacion(id_producto,nombre,factor_unidades,es_base,precio_venta)
SELECT p.id_producto,'Unidad',1,1,c.precio FROM @catalogo c JOIN producto p ON c.codigo=p.codigo_producto
UNION ALL
SELECT p.id_producto,CONCAT('Caja x ',c.factor),c.factor,0,c.precioCaja FROM @catalogo c JOIN producto p ON c.codigo=p.codigo_producto WHERE c.factor>1;
INSERT INTO producto_lote(id_producto,id_presentacion,numero_lote,fecha_vencimiento,cantidad_grupos)
SELECT p.id_producto,b.id_presentacion,c.lote,c.vence,IIF(b.es_base=1,c.cantidad,c.cajas)
FROM @catalogo c JOIN producto p ON c.codigo=p.codigo_producto JOIN producto_presentacion b ON b.id_producto=p.id_producto;

DECLARE @marcas TABLE (codigo nvarchar(60) PRIMARY KEY, nombre nvarchar(100));
INSERT INTO @marcas VALUES
(N'DG-001',N'Littmann'),
(N'DG-002',N'Omron Healthcare'),
(N'DG-003',N'Omron Healthcare'),
(N'DG-004',N'Omron Healthcare'),
(N'CP-003',N'Omron Healthcare'),
(N'PR-001',N'Kimberly-Clark'),
(N'PR-002',N'Kimberly-Clark'),
(N'PR-003',N'Kimberly-Clark'),
(N'HI-003',N'Kimberly-Clark'),
(N'CU-002',N'3M Health Care'),
(N'CU-004',N'3M Health Care'),
(N'PR-004',N'3M Health Care'),
(N'CU-001',N'Medline'),
(N'CU-003',N'Medline'),
(N'CO-001',N'Medline'),
(N'CO-003',N'Medline'),
(N'HI-004',N'Medline'),
(N'RH-003',N'Medline'),
(N'LA-001',N'Becton Dickinson (BD)'),
(N'LA-002',N'Becton Dickinson (BD)'),
(N'LA-003',N'Nipro Medical'),
(N'LA-004',N'Nipro Medical'),
(N'HI-001',N'B. Braun'),
(N'HI-002',N'B. Braun'),
(N'CO-004',N'B. Braun'),
(N'MO-001',N'Drive Medical'),
(N'MO-002',N'Drive Medical'),
(N'MO-003',N'Drive Medical'),
(N'MO-004',N'Drive Medical'),
(N'CO-002',N'North Medical'),
(N'RH-001',N'North Medical'),
(N'RH-002',N'North Medical'),
(N'RH-004',N'North Medical'),
(N'CP-001',N'North Medical'),
(N'CP-002',N'North Medical'),
(N'CP-004',N'North Medical');

INSERT INTO dbo.marca(nombre,activo)
SELECT DISTINCT x.nombre,1 FROM @marcas x
WHERE NOT EXISTS(SELECT 1 FROM dbo.marca WITH (UPDLOCK,HOLDLOCK) WHERE nombre=x.nombre);
UPDATE p SET id_marca=m.id_marca
FROM dbo.producto p JOIN @marcas x ON p.codigo_producto=x.codigo
JOIN dbo.marca m ON m.nombre=x.nombre WHERE p.id_marca IS NULL;

-- Lotes adicionales con vencimientos relativos a la fecha de instalación.
DECLARE @lotes TABLE (codigo nvarchar(60), lote nvarchar(100), dias int, cantidad int);
INSERT INTO @lotes VALUES
    (N'HI-001',N'LOT-HI01-ALERTA',14,12),
    (N'CU-001',N'LOT-CU01-ALERTA',22,25),
    (N'CU-004',N'LOT-CU04-ALERTA',27,18),
    (N'LA-001',N'LOT-LA01-VENC',-5,15);
INSERT INTO producto_lote(id_producto,id_presentacion,numero_lote,fecha_vencimiento,cantidad_grupos)
SELECT p.id_producto,b.id_presentacion,x.lote,DATEADD(day,x.dias,CONVERT(date,GETDATE())),x.cantidad
FROM @lotes x JOIN producto p ON x.codigo=p.codigo_producto
JOIN producto_presentacion b ON b.id_producto=p.id_producto AND b.es_base=1;

-- 07. Verificación de la instalación
IF (SELECT COUNT(*) FROM dbo.producto) <> 36
   OR (SELECT COUNT(*) FROM dbo.producto_presentacion) <> 60
   OR (SELECT COUNT(*) FROM dbo.producto_lote) <> 64
   OR EXISTS (SELECT 1 FROM dbo.producto WHERE id_marca IS NULL)
    THROW 51001, N'El inventario inicial está incompleto.', 1;
IF (SELECT COUNT(*) FROM sys.foreign_keys WHERE is_ms_shipped = 0) <> 32
    THROW 51002, N'Faltan relaciones.', 1;
COMMIT TRANSACTION;
END TRY
BEGIN CATCH
    IF @@TRANCOUNT > 0 ROLLBACK TRANSACTION;
    THROW;
END CATCH;
GO
SELECT DB_NAME() AS base_de_datos,
       (SELECT COUNT(*) FROM sys.tables WHERE is_ms_shipped = 0) AS tablas,
       (SELECT COUNT(*) FROM sys.foreign_keys WHERE is_ms_shipped = 0) AS claves_foraneas,
       (SELECT COUNT(*) FROM dbo.rol) AS roles,
       (SELECT COUNT(*) FROM dbo.operacion) AS operaciones,
       (SELECT COUNT(*) FROM dbo.metodo_pago) AS medios_de_pago,
       (SELECT COUNT(*) FROM dbo.producto) AS productos,
       (SELECT COUNT(*) FROM dbo.producto_presentacion) AS presentaciones,
       (SELECT COUNT(*) FROM dbo.producto_lote) AS lotes;
GO
SET NOEXEC OFF;
GO
