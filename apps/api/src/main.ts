import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { NodeAdapter } from '@nestjs/platform-node';
import { AppModule } from './app.module';
import { DemoModule } from './modules/demo/demo.module';
import { OperationalAppModule } from './operational-app.module';

async function bootstrap() {
  const demoEnabled = process.env.POS_DEMO === '1' && process.env.NODE_ENV !== 'production';
  const appModule = process.env.PGHOST ? OperationalAppModule : AppModule;
  const app = await NestFactory.create(demoEnabled ? DemoModule : appModule, new NodeAdapter());
  if (!demoEnabled && appModule === OperationalAppModule) app.enableShutdownHooks();
  const port = demoEnabled ? Number(process.env.POS_DEMO_PORT ?? 3011) : 3001;
  await app.listen(port, '127.0.0.1');
}

bootstrap().catch((error: unknown) => {
  console.error(error);
  process.exitCode = 1;
});
