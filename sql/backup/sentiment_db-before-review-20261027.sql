-- MySQL dump 10.13  Distrib 8.4.9, for Win64 (x86_64)
--
-- Host: localhost    Database: sentiment_db
-- ------------------------------------------------------
-- Server version	8.4.9

/*!40101 SET @OLD_CHARACTER_SET_CLIENT=@@CHARACTER_SET_CLIENT */;
/*!40101 SET @OLD_CHARACTER_SET_RESULTS=@@CHARACTER_SET_RESULTS */;
/*!40101 SET @OLD_COLLATION_CONNECTION=@@COLLATION_CONNECTION */;
/*!50503 SET NAMES utf8mb4 */;
/*!40103 SET @OLD_TIME_ZONE=@@TIME_ZONE */;
/*!40103 SET TIME_ZONE='+00:00' */;
/*!40014 SET @OLD_UNIQUE_CHECKS=@@UNIQUE_CHECKS, UNIQUE_CHECKS=0 */;
/*!40014 SET @OLD_FOREIGN_KEY_CHECKS=@@FOREIGN_KEY_CHECKS, FOREIGN_KEY_CHECKS=0 */;
/*!40101 SET @OLD_SQL_MODE=@@SQL_MODE, SQL_MODE='NO_AUTO_VALUE_ON_ZERO' */;
/*!40111 SET @OLD_SQL_NOTES=@@SQL_NOTES, SQL_NOTES=0 */;

--
-- Current Database: `sentiment_db`
--

CREATE DATABASE /*!32312 IF NOT EXISTS*/ `sentiment_db` /*!40100 DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_general_ci */ /*!80016 DEFAULT ENCRYPTION='N' */;

USE `sentiment_db`;

--
-- Table structure for table `sentiment_dict`
--

DROP TABLE IF EXISTS `sentiment_dict`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `sentiment_dict` (
  `id` bigint NOT NULL AUTO_INCREMENT COMMENT '主键',
  `word` varchar(50) NOT NULL COMMENT '情感词',
  `polarity` tinyint NOT NULL COMMENT '极性：1 正向 / -1 负向',
  `weight` decimal(6,2) NOT NULL DEFAULT '1.00' COMMENT '情感强度权重',
  `category` varchar(50) DEFAULT NULL COMMENT '类别（可选，如 名词/动词/评价词）',
  `is_custom` tinyint NOT NULL DEFAULT '1' COMMENT '是否自定义：1 用户自定义 / 0 内置',
  `create_time` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间',
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_word` (`word`)
) ENGINE=InnoDB AUTO_INCREMENT=11 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci COMMENT='情感词典表';
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `sentiment_dict`
--

LOCK TABLES `sentiment_dict` WRITE;
/*!40000 ALTER TABLE `sentiment_dict` DISABLE KEYS */;
INSERT INTO `sentiment_dict` VALUES (1,'性价比高',1,2.00,'评价词',1,'2026-10-14 17:14:35'),(2,'服务态度差',-1,2.00,'评价词',1,'2026-10-14 17:14:35'),(3,'强烈推荐',1,2.50,'评价词',1,'2026-10-14 17:14:35');
/*!40000 ALTER TABLE `sentiment_dict` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `sentiment_record`
--

DROP TABLE IF EXISTS `sentiment_record`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `sentiment_record` (
  `id` bigint NOT NULL AUTO_INCREMENT COMMENT '主键',
  `user_id` bigint NOT NULL COMMENT '所属用户',
  `category` varchar(20) NOT NULL DEFAULT 'personal' COMMENT '分析分类：personal 个人情感 / product 商品分析',
  `content` text NOT NULL COMMENT '待分析文本',
  `sentiment_type` tinyint NOT NULL DEFAULT '0' COMMENT '情感结果：1 正向 / 0 中性 / -1 负向',
  `score` decimal(8,4) DEFAULT '0.0000' COMMENT '情感得分',
  `confidence` decimal(8,4) DEFAULT '0.0000' COMMENT '置信度（0~1）',
  `keywords` varchar(255) DEFAULT NULL COMMENT '命中的情感关键词（逗号分隔）',
  `engine_type` varchar(20) NOT NULL DEFAULT 'dictionary' COMMENT '分析引擎：dictionary',
  `create_time` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '分析时间',
  `deleted` tinyint NOT NULL DEFAULT '0' COMMENT '逻辑删除：0 否 1 是',
  PRIMARY KEY (`id`),
  KEY `idx_user_time` (`user_id`,`create_time`),
  KEY `idx_user_cat_time` (`user_id`,`category`,`create_time`)
) ENGINE=InnoDB AUTO_INCREMENT=72 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci COMMENT='情感分析记录表';
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `sentiment_record`
--

LOCK TABLES `sentiment_record` WRITE;
/*!40000 ALTER TABLE `sentiment_record` DISABLE KEYS */;
INSERT INTO `sentiment_record` VALUES (1,1,'product','第二次买了，一如既往地好',0,0.0000,0.0000,'','dictionary','2026-10-14 18:37:57',0),(2,1,'product','面料很舒服，洗了两次也没起球，很满意',1,4.2000,1.0000,'舒服,满意','dictionary','2026-10-14 18:37:57',0),(3,1,'product','颜色比图片暗一些，但质量还行',0,0.0000,0.0000,'','dictionary','2026-10-14 18:37:57',0),(4,1,'product','收到货发现有个小破洞，客服半天不回，太失望了',-1,-2.7000,1.0000,'失望','dictionary','2026-10-14 18:37:57',0),(5,1,'personal','保温效果特别好，早上装的水晚上还是温的',1,1.8000,1.0000,'好','dictionary','2026-10-14 18:37:57',0),(6,1,'product','颜值在线，同事都问我在哪买的',0,0.0000,0.0000,'','dictionary','2026-10-14 18:37:57',0),(7,1,'personal','亮度可调很实用，孩子写作业用了两个月没坏',0,0.0000,0.0000,'','dictionary','2026-10-14 18:37:57',0),(8,1,'personal','杯盖有点松，倒水会漏，不太行',0,0.0000,0.0000,'','dictionary','2026-10-14 18:37:57',0),(9,1,'product','用了三天就不亮了，质量堪忧',0,0.0000,0.0000,'','dictionary','2026-10-14 18:37:57',0),(10,1,'product','客服态度不好，退换货折腾了一周',0,0.0000,0.0000,'','dictionary','2026-10-14 18:37:57',0),(11,1,'product','性价比一般，同价位有更好的选择',0,0.0000,0.0000,'','dictionary','2026-10-14 18:37:57',0),(12,1,'personal','纸质不错，书写顺滑不透墨',0,0.0000,0.0000,'','dictionary','2026-10-14 18:37:57',0),(13,1,'personal','封面设计挺好看的',1,1.6900,1.0000,'好看','dictionary','2026-10-14 18:37:57',0),(14,1,'product','手机很轻薄，屏幕显示细腻，用了一整天一点也不卡，续航也顶得住，很满意的一次购物。',1,2.2500,1.0000,'满意','dictionary','2026-10-16 15:15:09',0),(15,1,'product','拍照是真的强，随手一拍都清晰，夜景噪点控制得很好，物流第二天就到，包装也严实。',1,2.7000,1.0000,'清晰,好','dictionary','2026-10-16 15:22:13',0),(16,1,'product','拍照是真的强，随手一拍都清晰，夜景噪点控制得很好，物流第二天就到，包装也严实。',1,2.7000,1.0000,'清晰,好','dictionary','2026-10-16 15:22:14',0),(17,1,'product','配置对得起这个价，日常刷视频够用，就是玩游戏会有点发热，不算惊喜也不算失望。',0,0.3000,0.3000,'惊喜,失望','dictionary','2026-10-16 15:22:15',0),(18,1,'product','刚用一天就自动关机，充电还充不进去，客服让我寄回检测，来回折腾太麻烦了。',0,0.0000,0.0000,'','dictionary','2026-10-16 15:22:17',0),(69,1,'personal','最近状态不错，早起跑步坚持了十天，虽然累但心里很踏实，感觉自己慢慢在变好。',0,0.0000,0.0000,'','dictionary','2026-10-16 15:58:14',0),(70,1,'personal','最近状态不错，早起跑步坚持了十天，虽然累但心里很踏实，感觉自己慢慢在变好。',0,0.0000,0.0000,'','dictionary','2026-10-16 15:58:15',0),(71,1,'product','这条裙子的面料透气，洗了也不掉色，做工细致，会回购。',1,5.1000,1.0000,'透气,掉色,细致,回购','dictionary','2026-10-22 11:19:56',1);
/*!40000 ALTER TABLE `sentiment_record` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `sys_log`
--

DROP TABLE IF EXISTS `sys_log`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `sys_log` (
  `id` bigint NOT NULL AUTO_INCREMENT COMMENT '主键',
  `user_id` bigint DEFAULT NULL COMMENT '操作用户',
  `action` varchar(100) DEFAULT NULL COMMENT '操作描述',
  `detail` varchar(500) DEFAULT NULL COMMENT '操作详情',
  `create_time` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '操作时间',
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci COMMENT='操作日志表';
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `sys_log`
--

LOCK TABLES `sys_log` WRITE;
/*!40000 ALTER TABLE `sys_log` DISABLE KEYS */;
/*!40000 ALTER TABLE `sys_log` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `sys_user`
--

DROP TABLE IF EXISTS `sys_user`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `sys_user` (
  `id` bigint NOT NULL AUTO_INCREMENT COMMENT '主键',
  `username` varchar(50) NOT NULL COMMENT '用户名',
  `password` varchar(100) NOT NULL COMMENT '密码（BCrypt 加密）',
  `nickname` varchar(50) DEFAULT NULL COMMENT '昵称',
  `avatar` varchar(255) DEFAULT NULL COMMENT '头像 URL',
  `role` varchar(20) NOT NULL DEFAULT 'USER' COMMENT '角色：USER / ADMIN',
  `create_time` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间',
  `deleted` tinyint NOT NULL DEFAULT '0' COMMENT '逻辑删除：0 否 1 是',
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_username` (`username`)
) ENGINE=InnoDB AUTO_INCREMENT=3 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci COMMENT='用户表';
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `sys_user`
--

LOCK TABLES `sys_user` WRITE;
/*!40000 ALTER TABLE `sys_user` DISABLE KEYS */;
INSERT INTO `sys_user` VALUES (1,'admin','$2a$10$gql89UE.zUII0d9K7fWE5O.7CkSk95q523diecI9euBj3gn1pxeaq','系统管理员',NULL,'ADMIN','2026-10-14 17:21:19',0),(2,'probeuser5','$2a$10$Dr/tZfwuHYvmFQUJJMa2dO08MZIMco3mEQN3897.wmKLQEbRQ.fY6','临时校验',NULL,'USER','2026-10-22 11:40:30',0);
/*!40000 ALTER TABLE `sys_user` ENABLE KEYS */;
UNLOCK TABLES;
/*!40103 SET TIME_ZONE=@OLD_TIME_ZONE */;

/*!40101 SET SQL_MODE=@OLD_SQL_MODE */;
/*!40014 SET FOREIGN_KEY_CHECKS=@OLD_FOREIGN_KEY_CHECKS */;
/*!40014 SET UNIQUE_CHECKS=@OLD_UNIQUE_CHECKS */;
/*!40101 SET CHARACTER_SET_CLIENT=@OLD_CHARACTER_SET_CLIENT */;
/*!40101 SET CHARACTER_SET_RESULTS=@OLD_CHARACTER_SET_RESULTS */;
/*!40101 SET COLLATION_CONNECTION=@OLD_COLLATION_CONNECTION */;
/*!40111 SET SQL_NOTES=@OLD_SQL_NOTES */;

-- Dump completed on 2026-10-27  9:10:52
