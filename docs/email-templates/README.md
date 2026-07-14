# 月牙的厨房日记 · 邮件验证码模板

对齐 admin-web（new-api 风）视觉：白底、轻边框、主色约 `#4F8FEA`，品牌文案「月牙的厨房日记」。

## 腾讯云 SES（已配置规划）

| 项 | 值 |
|---|---|
| Region | `ap-hongkong` |
| Endpoint | `ses.tencentcloudapi.com` |
| 发信地址 | `noreply@mail.your-domain.example` |
| 发信人名称 | `月牙的厨房日记` |
| SecretId / SecretKey | 仅环境变量，**勿写入仓库** |

| 场景 | 控制台 TemplateId | 本地文件 |
|---|---|---|
| 绑定邮箱 | `<ses-bind-template-id>` | `bind-email.html` / `bind-email.txt` |
| 注册 | `<ses-register-template-id>` | `register.html` / `register.txt` |
| 修改密码 | `<ses-reset-template-id>` | `reset-password.html` / `reset-password.txt` |

建议主题：

- 绑定：`【月牙的厨房日记】绑定邮箱验证码 {{code}}`
- 注册：`【月牙的厨房日记】注册验证码 {{code}}`
- 改密：`【月牙的厨房日记】修改密码验证码 {{code}}`

## 变量

| 变量 | 说明 | 示例 |
|---|---|---|
| `{{code}}` | 验证码（建议 6 位数字） | `384291` |
| `{{expireMinutes}}` | 有效分钟数 | `5` |
| `{{email}}` | 目标邮箱 | `user@example.com` |
| `{{wechatNickname}}` | 绑定场景：当前微信昵称；无则「微信用户」 | `小厨娘` |

控制台模板变量名需与发送 API 的 `TemplateData` 键一致（实现时统一为上述名称，勿带双花括号写入 JSON 键）。

## 发件建议

- 使用 SES 模板发送，本地 HTML 作对照与备份
- 配好发信域名 SPF / DKIM
- 发送时限流，避免刷爆额度

## 说明

模板与 SES TemplateId 已对齐规划；发送逻辑待任务实现阶段接入。
