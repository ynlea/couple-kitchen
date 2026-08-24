import type { DishCategory } from '../types/dish'

/**
 * 游客态示例菜单:本地内置,零网络依赖。
 * imageUrl 留空,dish-card / 详情页自动走占位样式(审核环境可能断网,禁止外链图)。
 * id 统一用 sample- 前缀,避免与真实菜品 id 冲突。
 */
export const SAMPLE_MENU_CATEGORIES: DishCategory[] = [
  {
    id: 'sample-cat-recommend',
    name: '今日推荐',
    dishes: [
      {
        id: 'sample-dish-tomato-beef',
        name: '番茄炖牛腩',
        description: '酸甜浓郁的番茄汤底,牛腩炖到软烂入味,拌饭一绝',
        imageUrl: '',
        tags: ['招牌', '下饭']
      },
      {
        id: 'sample-dish-garlic-shrimp',
        name: '蒜香黄油虾',
        description: '黄油蒜香裹满弹嫩大虾,简单快手又有排面',
        imageUrl: '',
        tags: ['快手菜']
      }
    ]
  },
  {
    id: 'sample-cat-home',
    name: '家常菜',
    dishes: [
      {
        id: 'sample-dish-mapo-tofu',
        name: '麻婆豆腐',
        description: '麻辣鲜香,豆腐嫩滑,配米饭能吃两碗',
        imageUrl: '',
        tags: ['川菜', '下饭']
      },
      {
        id: 'sample-dish-scrambled-eggs',
        name: '番茄炒蛋',
        description: '国民家常菜,酸甜适口,永远吃不腻',
        imageUrl: '',
        tags: ['经典']
      },
      {
        id: 'sample-dish-stir-lettuce',
        name: '蚝油生菜',
        description: '清爽脆嫩,五分钟出锅的绿叶担当',
        imageUrl: '',
        tags: ['素食', '快手菜']
      },
      {
        id: 'sample-dish-braised-chicken',
        name: '黄焖鸡',
        description: '鸡肉吸饱酱汁,土豆粉糯,汤汁泡饭超满足',
        imageUrl: '',
        tags: ['下饭']
      }
    ]
  },
  {
    id: 'sample-cat-soup',
    name: '汤羹',
    dishes: [
      {
        id: 'sample-dish-corn-rib-soup',
        name: '玉米排骨汤',
        description: '清甜玉米配软糯排骨,慢火煨出一锅温暖',
        imageUrl: '',
        tags: ['养生']
      },
      {
        id: 'sample-dish-tomato-egg-soup',
        name: '紫菜蛋花汤',
        description: '三分钟搞定的快手例汤,鲜掉眉毛',
        imageUrl: '',
        tags: ['快手菜', '素食']
      }
    ]
  },
  {
    id: 'sample-cat-dessert',
    name: '甜品饮品',
    dishes: [
      {
        id: 'sample-dish-mango-sago',
        name: '杨枝甘露',
        description: '芒果西柚西米露,冰凉香甜的饭后治愈',
        imageUrl: '',
        tags: ['甜品']
      },
      {
        id: 'sample-dish-milk-tea',
        name: '手作珍珠奶茶',
        description: '自己煮的珍珠更 Q 弹,甜度自己说了算',
        imageUrl: '',
        tags: ['饮品']
      },
      {
        id: 'sample-dish-toast',
        name: '岩烧乳酪吐司',
        description: '芝士流心拉丝,早餐下午茶都合适',
        imageUrl: '',
        tags: ['烘焙']
      }
    ]
  }
]

/** 游客态菜品详情用的示例扩展信息(id → 详情文案) */
export interface SampleDishDetailInfo {
  steps: string[]
  tips: string
}

export const SAMPLE_DISH_DETAILS: Record<string, SampleDishDetailInfo> = {
  'sample-dish-tomato-beef': {
    steps: [
      '牛腩切块焯水去浮沫,番茄顶部划十字烫皮去皮',
      '热锅炒化番茄出沙,加牛腩翻炒上色',
      '加热水没过食材,小火慢炖 90 分钟',
      '加盐调味,收汁至浓稠即可'
    ],
    tips: '加点洋葱和一小块黄油,汤底会更浓郁'
  },
  'sample-dish-mango-sago': {
    steps: [
      '西米煮至透明后过凉水',
      '芒果一半打泥一半切丁',
      '椰浆牛奶混合芒果泥搅匀',
      '加入西米和果丁,冷藏半小时更好喝'
    ],
    tips: '西米一定要水开再下锅,中途不加盖才不会坨'
  }
}
