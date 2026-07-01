export interface DefaultMenuDish {
  id: string
  name: string
  description: string
  imageUrl: string
  tags: string[]
  sortOrder: number
}

export interface DefaultMenuCategory {
  id: string
  name: string
  sortOrder: number
  dishes: DefaultMenuDish[]
}

export const DEFAULT_MENU_CATEGORIES: DefaultMenuCategory[] = [
  {
    id: 'today',
    name: '今日推荐',
    sortOrder: 10,
    dishes: [
      {
        id: 'red-braised-ribs',
        name: '红烧排骨',
        description: '浓油赤酱，软烂脱骨',
        imageUrl: 'https://images.unsplash.com/photo-1544025162-d76694265947?w=240&h=240&fit=crop&q=80',
        tags: ['下饭', '热门'],
        sortOrder: 10
      },
      {
        id: 'tomato-eggs',
        name: '番茄炒蛋',
        description: '酸甜可口，百吃不厌',
        imageUrl: 'https://images.unsplash.com/photo-1512058564366-18510be2db19?w=240&h=240&fit=crop&q=80',
        tags: ['快手', '下饭'],
        sortOrder: 20
      }
    ]
  },
  {
    id: 'home',
    name: '家常菜',
    sortOrder: 20,
    dishes: [
      {
        id: 'fish-flavor-pork',
        name: '鱼香肉丝',
        description: '酸甜微辣',
        imageUrl: 'https://images.unsplash.com/photo-1555939594-58d7cb561ad1?w=240&h=240&fit=crop&q=80',
        tags: ['下饭', '微辣'],
        sortOrder: 10
      },
      {
        id: 'twice-cooked-pork',
        name: '回锅肉',
        description: '五花肉配蒜苗',
        imageUrl: 'https://images.unsplash.com/photo-1604908176997-125f25cc6f3d?w=240&h=240&fit=crop&q=80',
        tags: ['热门', '下饭'],
        sortOrder: 20
      }
    ]
  },
  {
    id: 'fast',
    name: '快手菜',
    sortOrder: 30,
    dishes: [
      {
        id: 'stir-fried-veggie',
        name: '清炒时蔬',
        description: '清爽解腻',
        imageUrl: 'https://images.unsplash.com/photo-1577303935007-0d306ee63800?w=240&h=240&fit=crop&q=80',
        tags: ['快手', '清淡'],
        sortOrder: 10
      },
      {
        id: 'scallion-beef',
        name: '葱爆牛肉',
        description: '嫩滑多汁',
        imageUrl: 'https://images.unsplash.com/photo-1603048588665-791ca8aea617?w=240&h=240&fit=crop&q=80',
        tags: ['快手', '下饭'],
        sortOrder: 20
      }
    ]
  },
  {
    id: 'soup',
    name: '汤类',
    sortOrder: 40,
    dishes: [
      {
        id: 'seaweed-egg-soup',
        name: '紫菜蛋花汤',
        description: '家的味道',
        imageUrl: 'https://images.unsplash.com/photo-1547592166-23ac45744acd?w=240&h=240&fit=crop&q=80',
        tags: ['清淡', '快手'],
        sortOrder: 10
      },
      {
        id: 'corn-rib-soup',
        name: '玉米排骨汤',
        description: '鲜甜滋补',
        imageUrl: 'https://images.unsplash.com/photo-1604908176997-125f25cc6f3d?w=240&h=240&fit=crop&q=80',
        tags: ['营养'],
        sortOrder: 20
      }
    ]
  },
  {
    id: 'staple',
    name: '主食',
    sortOrder: 50,
    dishes: [
      {
        id: 'rice',
        name: '白米饭',
        description: '粒粒饱满',
        imageUrl: 'https://images.unsplash.com/photo-1586201375761-83865001e8ac?w=240&h=240&fit=crop&q=80',
        tags: ['必备'],
        sortOrder: 10
      },
      {
        id: 'beef-noodle',
        name: '番茄牛腩面',
        description: '浓郁番茄',
        imageUrl: 'https://images.unsplash.com/photo-1569718212165-3a8278d5f624?w=240&h=240&fit=crop&q=80',
        tags: ['推荐'],
        sortOrder: 20
      }
    ]
  },
  {
    id: 'light',
    name: '减脂餐',
    sortOrder: 60,
    dishes: [
      {
        id: 'chicken-salad',
        name: '鸡胸肉沙拉',
        description: '高蛋白低脂',
        imageUrl: 'https://images.unsplash.com/photo-1546069901-ba9599a7e63c?w=240&h=240&fit=crop&q=80',
        tags: ['健康', '减脂'],
        sortOrder: 10
      },
      {
        id: 'quinoa-bowl',
        name: '藜麦蔬菜碗',
        description: '超级食物',
        imageUrl: 'https://images.unsplash.com/photo-1512621776951-a57141f2eefd?w=240&h=240&fit=crop&q=80',
        tags: ['减脂'],
        sortOrder: 20
      }
    ]
  },
  {
    id: 'drink',
    name: '饮品',
    sortOrder: 70,
    dishes: [
      {
        id: 'plum-drink',
        name: '酸梅汤',
        description: '解腻神器',
        imageUrl: 'https://images.unsplash.com/photo-1544145945-f90425340c7e?w=240&h=240&fit=crop&q=80',
        tags: ['冰镇'],
        sortOrder: 10
      },
      {
        id: 'lemon-honey',
        name: '柠檬蜂蜜水',
        description: '美白暖胃',
        imageUrl: 'https://images.unsplash.com/photo-1621263764928-df1444c5e859?w=240&h=240&fit=crop&q=80',
        tags: ['温热'],
        sortOrder: 20
      }
    ]
  },
  {
    id: 'dessert',
    name: '甜品',
    sortOrder: 80,
    dishes: [
      {
        id: 'mango-pudding',
        name: '芒果布丁',
        description: '丝滑甜蜜',
        imageUrl: 'https://images.unsplash.com/photo-1551024506-0bccd828d307?w=240&h=240&fit=crop&q=80',
        tags: ['冰品', '推荐'],
        sortOrder: 10
      },
      {
        id: 'red-bean-dumpling',
        name: '红豆沙小圆子',
        description: '软糯香甜',
        imageUrl: 'https://images.unsplash.com/photo-1551024506-0bccd828d307?w=240&h=240&fit=crop&q=80',
        tags: ['温热'],
        sortOrder: 20
      }
    ]
  }
]
