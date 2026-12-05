import { Module } from '@nestjs/common'
import { AuthModule } from '../auth/auth.module'
import { UploadsModule } from '../uploads/uploads.module'
import { AdminRecipesController } from './admin-recipes.controller'
import { RecipesService } from './recipes.service'

@Module({
  imports: [AuthModule, UploadsModule],
  controllers: [AdminRecipesController],
  providers: [RecipesService],
  exports: [RecipesService],
})
export class RecipesModule {}
