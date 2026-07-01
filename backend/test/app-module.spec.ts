import { Test } from '@nestjs/testing'
import { AppModule } from '../src/app.module'

describe('AppModule', () => {
  it('compiles with registered modules and providers', async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule]
    }).compile()

    await moduleRef.close()
  })
})
