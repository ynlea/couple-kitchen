import { Module } from '@nestjs/common'
import { AuthModule } from '../auth/auth.module'
import { UploadsModule } from '../uploads/uploads.module'
import { DishReviewsController } from './dish-reviews.controller'
import { DishReviewsService } from './dish-reviews.service'

@Module({
  imports: [
    AuthModule,
    UploadsModule
  ],
  controllers: [DishReviewsController],
  providers: [DishReviewsService],
  exports: [DishReviewsService]
})
export class DishReviewsModule {}
