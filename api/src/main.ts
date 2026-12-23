import { ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { resolveCorsOrigins } from './cors';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);

  // DTO の入力バリデーションをグローバルに有効化する
  app.useGlobalPipes(new ValidationPipe({ transform: true }));

  // 許可 origin は CORS_ORIGIN 環境変数で制限できる（カンマ区切りで複数指定可）。
  // 未設定時は '*' のまま（現行互換・issue #26）
  app.enableCors({
    origin: resolveCorsOrigins(),
    // x-api-key は APIキー認証（issue #27）で使うため、プリフライト対応含めて許可する
    allowedHeaders: 'Origin, X-Requested-With, Content-Type, Accept, X-API-Key',
  });

  await app.listen(3000);
}
bootstrap();
