import { ValidationPipe } from '@nestjs/common'
import { NestFactory } from '@nestjs/core'
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger'
import { AppModule } from './app.module'

async function bootstrap () {
  const app = await NestFactory.create(AppModule)
  const apiPrefix = 'api/v1'

  app.setGlobalPrefix(apiPrefix)
  app.useGlobalPipes(new ValidationPipe({
    transform: true,
    whitelist: true
  }))

  const corsOrigins = process.env.CORS_ORIGINS?.split(',')
    .map(origin => origin.trim())
    .filter(Boolean)

  app.enableCors({
    origin: corsOrigins && corsOrigins.length > 0 ? corsOrigins : true
  })

  if (process.env.NODE_ENV !== 'production') {
    const config = new DocumentBuilder()
      .setTitle('Couple Meal API')
      .setDescription('Self-hosted backend API for the couple meal mini-program.')
      .setVersion('0.1.0')
      .addBearerAuth()
      .build()
    const document = SwaggerModule.createDocument(app, config)
    SwaggerModule.setup('api/docs', app, document)
  }

  const port = Number(process.env.PORT ?? 3000)
  await app.listen(port)
}

void bootstrap()
