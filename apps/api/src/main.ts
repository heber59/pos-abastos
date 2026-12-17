import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { type NestNodeApplication, NodeAdapter } from '@nestjs/platform-node';
import { AppModule } from './app.module';
import { DemoModule } from './modules/demo/demo.module';
import { OperationalAppModule } from './operational-app.module';

async function bootstrap() {
  const demoEnabled = process.env.POS_DEMO === '1' && process.env.NODE_ENV !== 'production';
  const appModule = process.env.PGHOST ? OperationalAppModule : AppModule;
  const app = await NestFactory.create<NestNodeApplication>(demoEnabled ? DemoModule : appModule, new NodeAdapter());
  app.useBodyParser('json', { limit: 192 * 1024 });
  if (!demoEnabled && appModule === OperationalAppModule) app.enableShutdownHooks();
  const port = demoEnabled ? Number(process.env.POS_DEMO_PORT ?? 3011) : 3001;
  const host = demoEnabled ? '127.0.0.1' : process.env.POS_API_HOST ?? '127.0.0.1';
  await app.listen(port, host);
}

bootstrap().catch((error: unknown) => {
  console.error(error);
  process.exitCode = 1;
});
