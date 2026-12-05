import { Module } from '@nestjs/common'
import { AuthModule } from '../auth/auth.module'
import { RecipesModule } from '../recipes/recipes.module'
import { MenuController } from './menu.controller'
import { MenuService } from './menu.service'

@Module({
  imports: [AuthModule, RecipesModule],
  controllers: [MenuController],
  providers: [MenuService]
})
export class MenuModule {}
