// ============================================================================
// 《神秘复苏：大昌市档案》第一卷完整五幕长篇剧情脚本库（覆盖原著第 1～300 章）
// 原著渐进式孤狼->组队节奏：
// - 第一幕（七中 + 福仁商场）：杨间单枪匹马孤狼独行；张伟在安全屋当搞笑金主死党（王小明要到黄岗村之后才抵大昌）
// - 第二幕（黄岗村血色鬼棺）：勘破差额规律，救出失踪三个月的老牌刑警【冯全】（剧情NPC，脱困后回总部休养并赠予坟土与补给，不入队）
// - 第三幕（小强俱乐部暗战）：攻入金库前厅，本土驭鬼者【张韩（恶鬼刺青）】反水归顺入队，与杨间双人合围不死王小强
// - 第四幕（民国古宅头七复活）：击败内鬼赵开明，镜前自缢三鬼平衡复苏，唤醒从杨间脚下影子里站起的【死机无头鬼影】入队
// - 第五幕（五秒计划终局）：杨间 + 张韩 + 死机无头鬼影（3员原著阵容 + 灵异载具）决战饿死鬼！
// ============================================================================

import type { ScriptCommand } from '../types.ts';

export const STORY = {
  gameTitle: '神秘复苏：大昌市档案',
  subTitle: 'MYSTERY REVIVAL — FIVE-ACT DACHANG CHRONICLES',
};

export const STORY_SCRIPTS: Record<string, ScriptCommand[]> = {
  // ==================== 序章 & 第一幕：七中晚自习鬼敲门 → 绝境吞眼觉醒 ====================
  prologue: [
    {
      op: 'say',
      speaker: '旁白 · 大昌市第七中学',
      text: '高三晚自习前夜，你在灵异论坛刷到一篇诡异的鬼故事帖——帖子里写着一个身穿民国黑衫、敲门索命的老人。你本以为只是恶作剧，直到第二天晚自习教室里走进一名脸色惨白、腹部诡异鼓胀的陌生男子。',
    },
    {
      op: 'say',
      speaker: '国际刑警 周正',
      portrait: 'portrait_zhouzheng',
      text: '“记住这三条铁律——第一，鬼无法被杀死！第二，能对付鬼的只有鬼！第三，洞察鬼的规律，是普通人唯一的活路！” 话音未落，整栋教学楼骤然停电，走廊深处响起沉闷的敲门声——“咚……咚咚……”',
    },
    { op: 'sfx', name: 'alert' },
    { op: 'flash', color: 'rgba(20, 14, 28, 0.82)', duration: 0.45 },
    {
      op: 'say',
      speaker: '国际刑警 周正（濒死）',
      portrait: 'portrait_zhouzheng',
      text: '“糟了……A 级敲门鬼来了，我体内的鬼婴也压不住了……同学，拿着我这部录了敲门声的卫星手机快跑！别听敲门声，找规律活下去！”',
    },
    {
      op: 'choice',
      prompt: '【生死抉择 ①】走廊外“咚、咚咚”的敲门声越来越近，此刻你只是普通高中生，如何脱身？',
      options: [
        {
          label: '冷静抄起讲台上的敲门录音手机，按周正所说反向摸黑撤离',
          steps: [
            {
              op: 'say',
              speaker: '杨间',
              text: '不能慌。敲门声是从楼梯东侧传来的——我抓起周正留下的录音手机，拉着几名幸存同学贴着西侧墙角悄声撤离，勉强避开了第一波必死诅咒。',
            },
          ],
        },
        {
          label: '直接冲出前门试图硬闯下楼',
          steps: [
            { op: 'sfx', name: 'shock' },
            {
              op: 'say',
              speaker: '杨间',
              text: '刚冲出教室门，刺骨的黑暗瞬间扑面而来，手背隐约浮现青灰尸斑！千钧一发之际你想起周正的警告，猛地缩回身抓起讲台上的录音手机改走西侧暗廊，险之又险地捡回一命！',
            },
          ],
        },
      ],
    },
    {
      op: 'say',
      speaker: '同班同学 方镜',
      text: '黑暗拐角处，平时沉默的同班同学方镜突然举着一张暗褐色人皮纸拦住去路，眼神阴毒：“杨间，我是重生回来的！未来你会害死我，今天你必须替我引开敲门鬼！”',
    },
    {
      op: 'choice',
      prompt: '【生死抉择 ②】方镜企图把你推向走廊里的黑衫老人，你该如何反制？',
      options: [
        {
          label: '按下周正手机外放敲门录音——借鬼杀鬼，反手把敲门鬼引向方镜！',
          steps: [
            { op: 'sfx', name: 'shock' },
            {
              op: 'say',
              speaker: '杨间',
              text: '“咚……咚咚……” 手机外放的敲门声在狭窄走廊炸响！黑衫老人瞬间改变目标死死盯住方镜。你在方镜惊恐的惨叫声中一把夺过散落的暗褐色【人皮纸】，头也不回地冲向后院！',
            },
          ],
        },
        {
          label: '假意服软套出人皮纸情报，趁其大意撞倒方镜并将响铃手机塞进他怀里',
          steps: [
            { op: 'sfx', name: 'shock' },
            {
              op: 'say',
              speaker: '杨间',
              text: '趁方镜得意分神的一瞬，你猛地撞开他夺下【人皮纸】，反手把播放着敲门声的手机甩向他脚边！黑衫老人阴影骤降，你趁机冲破走廊封锁！',
            },
          ],
        },
      ],
    },
    {
      op: 'say',
      speaker: '人皮纸（渗血字迹）',
      portrait: 'portrait_skinpaper',
      text: '整座七中已被敲门鬼的黑暗彻底封死，退无可退之际，一棵惨白枯死的【白骨树】诡异浮现在眼前，树干裂缝里正渗出一颗缓缓转动的血红眼珠！手中的人皮纸渗出字迹：“吞下它，驾驭鬼眼，否则十秒内必死。”',
    },
    {
      op: 'choice',
      prompt: '【生死抉择 ③】敲门声已在耳后三步响起，面对白骨树上那颗诡异的血红眼珠——',
      options: [
        {
          label: '没有退路了！一把抓下血红眼珠狠狠吞入腹中，强行驾驭鬼眼！',
          steps: [
            { op: 'sfx', name: 'shock' },
            { op: 'flash', color: 'rgba(225, 22, 48, 0.88)', duration: 0.65 },
            {
              op: 'cg',
              cgId: 'cg_ghost_eye',
              lines: [
                '冰冷刺骨的异物滑入喉咙，剧痛几乎撕裂意识——刹那间，杨间额头皮肤裂开，一只猩红诡异的竖瞳骤然睁开！',
                '“鬼无法被杀死，能对付鬼的只有鬼！” 一层猩红鬼域在绝境中轰然绽放，硬生生在敲门鬼的黑暗里撕开一道血色生路，带着幸存同学逃出七中！',
              ],
            },
          ],
        },
        {
          label: '咬牙再试着绕开白骨树寻找出口',
          steps: [
            { op: 'sfx', name: 'alert' },
            {
              op: 'say',
              speaker: '杨间',
              text: '四周全是鬼打墙般的死路，一只冰冷长满尸斑的手已几乎搭上你的肩膀！生死一念间，你不再犹豫，反手抠下白骨树上的血红眼珠狠狠吞了下去！',
            },
            { op: 'sfx', name: 'shock' },
            { op: 'flash', color: 'rgba(225, 22, 48, 0.88)', duration: 0.65 },
            {
              op: 'cg',
              cgId: 'cg_ghost_eye',
              lines: [
                '冰冷刺骨的异物滑入喉咙，剧痛几乎撕裂意识——刹那间，杨间额头皮肤裂开，一只猩红诡异的竖瞳骤然睁开！',
                '“鬼无法被杀死，能对付鬼的只有鬼！” 一层猩红鬼域在绝境中轰然绽放，硬生生在敲门鬼的黑暗里撕开一道血色生路，带着幸存同学逃出七中！',
              ],
            },
          ],
        },
      ],
    },
    {
      op: 'say',
      speaker: '接线员 刘小雨（卫星电话）',
      portrait: 'portrait_xiaoyu',
      text: '“喂？收到请回答！周正牺牲后我们定位到了他的卫星手机——你就是刚在七中驾驭鬼眼活下来的杨间吧？整座大昌市已被青黑色阴霾封锁，你先暂驻观江小区黄金安全屋，总部暂时抽调不出人手支援，前线只能靠你一个人先撑住！”',
    },
    {
      op: 'say',
      speaker: '杨间',
      portrait: 'battle_kain',
      text: '刚驾驭鬼眼，目前只摸索出一层鬼域，谁也不能轻信，靠自己反而最稳妥。先在安全屋院子里找死党张伟打听动静，或者去密室桌案看看刚夺来的人皮纸，然后我一个人杀回【大昌七中】夺回周正留下的黄金战车！',
    },
  ],

  humanSkinPaper: [
    {
      op: 'cg',
      cgId: 'cg_skin_paper',
      lines: [
        '摇曳的红鬼烛映照着黄金封存桌，那张冰冷粗糙的暗褐色人皮纸仿佛拥有活人呼吸，一行行渗血般的漆黑字迹缓缓蠕动浮现——',
        '“我叫杨间，当你看到这句话的时候我已经死了……不用怀疑，我就是未来的你留下的唯一生路。”',
      ],
    },
    {
      op: 'choice',
      prompt: '你要向黄金桌上的【人皮纸】追问哪一条禁忌线索？',
      options: [
        {
          label: '追问：我一个人在大昌市能找到哪些生力军与驾驭方案？',
          steps: [
            {
              op: 'say',
              speaker: '人皮纸',
              portrait: 'portrait_skinpaper',
              text: '“前两幕你只能靠自己闯过七中、【福仁商场(36,16)】与西北【黄岗村】；在鬼棺里救出老刑警冯全后可获赠坟土与补给；第三幕杀进西南【小强俱乐部(6,24)】时，身负恶鬼刺青的【张韩】会弃暗投明与你并肩……”',
            },
          ],
        },
        {
          label: '追问：大昌市地底埋藏着哪些灵异载具与传说凶器？',
          steps: [
            {
              op: 'say',
              speaker: '人皮纸',
              portrait: 'portrait_skinpaper',
              text: '“按 M 键启动灵异雷达：市郊池塘(10,19)停着【4444号公交】；西北(4,8)埋着【白骨树鬼眼残珠】；七中外(30,30)遗落【替死鬼镜信物】；古村双池(14,11)封印【鬼棺永动炉】；东北(41,11)藏着【棺材钉巨炮】……”',
            },
          ],
        },
        {
          label: '追问：王小明、王小强兄弟与内鬼赵开明的底细？',
          steps: [
            {
              op: 'say',
              speaker: '人皮纸',
              portrait: 'portrait_skinpaper',
              text: '“王小明是绝对理智的疯子，即便你在城西南(6,24)杀了他亲弟弟王小强，只要你还有利用价值他便不会翻脸；而真正的疯狗赵开明正带着【许愿鬼】躲在东北【民国古宅(39,5)】……”',
            },
          ],
        },
        {
          label: '追问：六十年后的终局是什么？（原著大结局伏笔）',
          steps: [
            {
              op: 'say',
              speaker: '人皮纸',
              portrait: 'portrait_skinpaper',
              text: '字迹陡然扭曲如血泪：“六十年后，世人遗忘了杨间，观江小区的金色神像流下鲜血，直到有人在刘小雨写满整面墙的卧室里喊出那个真名——【杨戬】……”',
            },
          ],
        },
      ],
    },
  ],

  // ==================== 观江安全屋：王小明教授（非入队战略顾问 NPC！） ====================
  profWangIntro: [
    {
      op: 'say',
      speaker: '王小明 教授',
      portrait: 'portrait_wangxiaoming',
      text: '杨间，不用拿那种防备的眼神看我。我没有驾驭厉鬼，不会跟你抢地盘，也不会拿着枪跟你去前线送死——我的战场在实验台。',
    },
    {
      op: 'say',
      speaker: '杨间',
      portrait: 'battle_kain',
      text: '听说小强俱乐部的王小强是你亲弟弟？我们迟早会撞上。',
    },
    {
      op: 'say',
      speaker: '王小明 教授',
      portrait: 'portrait_wangxiaoming',
      text: '在解决 S 级饿死鬼的天平上，谁能关押源头，谁在总部眼里就有最高权重。拿着这批实验级鬼烛与镇静剂，先去七中和福仁商场证明你能活下来。',
    },
    { op: 'sfx', name: 'heal' },
    { op: 'setFlag', flag: 'wangBriefed', value: true },
    { op: 'giveItem', itemId: 'med_pack', count: 2 },
    { op: 'giveItem', itemId: 'at_grenade', count: 1 },
    {
      op: 'say',
      speaker: '系统',
      text: '★ 获得王小明调拨的实验物资：【鬼血镇静注射剂 x2】、【红鬼烛灵异诱爆弹 x1】！（收集灵异媒介后可在隔壁黄金重工室合成红色鬼烛与传说凶器）',
    },
  ],

  profWangNormal: [
    {
      op: 'say',
      speaker: '王小明 教授',
      portrait: 'portrait_wangxiaoming',
      text: '每动用一次鬼眼都在消耗你的复苏极限。想活到决战，就照着实验推演走：先去黄岗村利用鬼棺完成双鬼平衡，再去民国古宅寻找第三只鬼的死机契机。',
    },
  ],

  profWangAfterXiaoqiang: [
    {
      op: 'say',
      speaker: '王小明 教授',
      portrait: 'portrait_wangxiaoming',
      text: '实验台前的王小明推了推眼镜，声音冷得没有一丝起伏：“王小强的尸体报告我已经看过了。把鬼域收起来，杨间——他依仗鬼骷髅挑衅刑警，死在你手里是他蠢。”',
    },
    {
      op: 'say',
      speaker: '杨间',
      portrait: 'battle_kain',
      text: '那可是你一母同胞的亲弟弟，你就这么算了？',
    },
    {
      op: 'say',
      speaker: '王小明 教授',
      portrait: 'portrait_wangxiaoming',
      text: '“在大昌市几百万条人命面前，私怨排在最后。这是我让人空投在城东北废墟(41,11)的【五秒计划·棺材钉巨炮】坐标，外加两发特制封魔弹……至于你我之间的账，等大昌市活下来以后再算。”',
    },
    { op: 'sfx', name: 'confirm' },
    { op: 'setFlag', flag: 'wangBrotherConfronted', value: true },
    { op: 'giveGold', amount: 800 },
    {
      op: 'say',
      speaker: '系统',
      text: '★ 王小明移交了决战科研权限：获得特别经费 +800 G，并锁定东北废墟(41,11)【棺材钉巨炮】埋藏坐标！',
    },
  ],

  // ==================== 观江安全屋：张伟（搞笑富二代死党 & 黄金后勤金主 NPC！） ====================
  zhangWeiSponsorAct1: [
    {
      op: 'say',
      speaker: '张伟 (阿伟)',
      portrait: 'portrait_zhangwei',
      text: '“腿哥！你可千万别拉我去前线跟鬼肉搏啊——周正早讲过了，普通人没驾驭鬼上去就是白给，伟爷我这点小身板只适合在安全屋里打吃鸡喊666！”',
    },
    {
      op: 'say',
      speaker: '张伟 (阿伟)',
      portrait: 'portrait_zhangwei',
      text: '“不过咱虽然没战斗力，但咱有钞能力啊！这是我爸刚批的 500 G 黄金启动经费和一块24K修补金板，腿哥你在前线放心莽，钱的事全包在阿伟身上！”',
    },
    { op: 'sfx', name: 'heal' },
    { op: 'setFlag', flag: 'zwSponsor1', value: true },
    { op: 'giveGold', amount: 500 },
    { op: 'giveItem', itemId: 'sp_plate', count: 1 },
    {
      op: 'say',
      speaker: '系统',
      text: '★ 收到死党张伟的第一笔黄金赞助：配额 +500 G、【高纯度黄金修补板 x1】！（推进主线幕次后可再次找阿伟领赞助与吐槽）',
    },
  ],

  zhangWeiSponsorAct3: [
    {
      op: 'say',
      speaker: '张伟 (阿伟)',
      portrait: 'portrait_zhangwei',
      text: '“腿哥你可算从黄岗村回来了！城西南(6,24)【小强俱乐部】那帮孙子居然敢跑来咱们观江小区强收股份！要不是有黄金大门挡着，伟爷差点就得给他们跪下了！”',
    },
    {
      op: 'say',
      speaker: '张伟 (阿伟)',
      portrait: 'portrait_zhangwei',
      text: '“对了，我爸打听到他们俱乐部里有个叫【张韩】的刺青驭鬼者为人挺讲义气，早就不满王小强胡作非为了。这 800 G 砸场子经费拿好，腿哥快带冯老哥去端了他们的老窝！”',
    },
    { op: 'sfx', name: 'heal' },
    { op: 'setFlag', flag: 'zwSponsor2', value: true },
    { op: 'giveGold', amount: 800 },
    {
      op: 'say',
      speaker: '系统',
      text: '★ 收到张伟的反击赞助金：配额 +800 G！（前往城西南 6,24 攻入【小强俱乐部】可收服刺青驭鬼者【张韩】！）',
    },
  ],

  zhangWeiDaily: [
    {
      op: 'say',
      speaker: '张伟 (阿伟)',
      portrait: 'portrait_zhangwei',
      text: '“腿哥放心去干掉那只饿死鬼！我跟珊珊就在黄金安全屋替你守着家——哪怕以后过个六十年，伟爷也把全部家产换成黄金给你留着，等你回来咱俩再去老网吧打最后一把吃鸡！”',
    },
  ],

  // ==================== 第三幕：小强俱乐部【张韩（恶鬼刺青）】脱离反水入队！ ====================
  recruitZhangHan: [
    {
      op: 'say',
      speaker: '刺青驭鬼者 张韩',
      portrait: 'portrait_zhanghan',
      text: '刚踏入防空金库前厅，一道肩披防割皮衣的冷峻身影主动收起戒备迎了上来：“杨间，先别动手！我是张韩——不是来替王小强卖命的。”',
    },
    {
      op: 'say',
      speaker: '刺青驭鬼者 张韩',
      portrait: 'portrait_zhanghan',
      text: '张韩扯开右肩衣领，露出一片仿佛活物般蠕动的暗红恶鬼刺青：“王小强和叶枫为了私吞黄金配额连严力都逼死了。我背上这只刺青鬼再用几次就会彻底复苏，整座大昌市只有你杨间走出了双鬼平衡的活路！”',
    },
    {
      op: 'say',
      speaker: '杨间',
      portrait: 'battle_kain',
      text: '想脱离小强俱乐部投靠我？可以，我这人向来赏罚分明。只要你守规矩，观江安全屋保你容身之处——现在交出你的投名状，带路端了这座金库！',
    },
    {
      op: 'say',
      speaker: '刺青驭鬼者 张韩',
      portrait: 'portrait_zhanghan',
      text: '“痛快！叶枫就守在前面中段车道，王小强躲在最北面的核心金库——今天我放出背上这只恶鬼替杨队开路！”',
    },
    { op: 'sfx', name: 'heal' },
    { op: 'setFlag', flag: 'rexRecruited', value: true },
    { op: 'recruit', memberId: 'rex' },
    {
      op: 'say',
      speaker: '系统',
      text: '★ 大昌本土驭鬼者【张韩 (Lv.6 背后恶鬼刺青)】正式归顺入队！（解锁必杀【刺青·恶鬼扑杀】与第 3 台灵异载具驾驶席，可组成全驭鬼者 3 车满编舰队！）',
    },
  ],

  // ==================== 第一幕副本①：大昌七中（杨间独行） ====================
  zhouZhengClassroom: [
    {
      op: 'say',
      speaker: '国际刑警 周正（残响）',
      portrait: 'portrait_zhouzheng',
      text: '高三(七)班讲台旁残留着暗青色的血迹与录音笔：“咳咳……杨间，如果你能独自活着重返七中，说明白骨树上的鬼眼没有选错人……”',
    },
    {
      op: 'say',
      speaker: '杨间',
      portrait: 'battle_kain',
      text: '周正，你用命换来八个同学活着走出校门，剩下的烂摊子我一个人也接得住。',
    },
    { op: 'sfx', name: 'heal' },
    { op: 'setFlag', flag: 'zhouMemorialSeen', value: true },
    { op: 'giveItem', itemId: 'med_pack', count: 2 },
    { op: 'giveGold', amount: 350 },
    {
      op: 'say',
      speaker: '系统',
      text: '★ 回收周正遗留的刑警配给包：获得【鬼血镇静注射剂 x2】与总部调拨金 +350 G！',
    },
  ],

  fangJingEvent: [
    {
      op: 'say',
      speaker: '杨间',
      portrait: 'battle_kain',
      text: '走廊尽头倒着同班同学方镜冰冷的尸体，手里还死死攥着一页写满未来灵异事件的残破笔记——他自以为是天命重生者，为了活命把同学推向鬼域，最后却死在了我借来的敲门声下。',
    },
    { op: 'sfx', name: 'confirm' },
    { op: 'setFlag', flag: 'fangJingChecked', value: true },
    { op: 'giveItem', itemId: 'at_grenade', count: 2 },
    { op: 'giveGold', amount: 260 },
    {
      op: 'say',
      speaker: '系统',
      text: '★ 从方镜背包中搜出私藏物资：获得【红鬼烛灵异诱爆弹 x2】与应急现金 +260 G！',
    },
  ],

  bunkerTankEvent: [
    { op: 'sfx', name: 'alert' },
    {
      op: 'say',
      speaker: 'A级 · 敲门鬼老人(分身)',
      portrait: 'enemy_bunker_guardian',
      text: '“咚……咚咚……” 教学楼东侧停车坪前，身穿民国盘扣黑长衫、满脸死灰尸斑的【敲门鬼分身】缓缓抬起了枯瘦僵硬的右手！',
    },
    {
      op: 'say',
      speaker: '杨间',
      portrait: 'battle_kain',
      text: '只有我一个人，没有退路——鬼眼，张开一层猩红鬼域撕开这道分身，夺回周正留下的黄金特勤战车！！',
    },
    {
      op: 'battle',
      enemies: ['bunker_guardian'],
      bg: 'bunker',
      onWin: [
        { op: 'setFlag', flag: 'bunkerGuardDefeated', value: true },
        { op: 'setFlag', flag: 'tankAcquired', value: true },
        { op: 'flash', color: 'rgba(220, 30, 45, 0.78)', duration: 0.65 },
        { op: 'sfx', name: 'mount' },
        { op: 'teleport', mapId: 'wasteland', x: 34, y: 27 },
        { op: 'unlockTank', tankId: 'azure_wolf', mountNow: true },
        {
          op: 'say',
          speaker: '接线员 刘小雨',
          portrait: 'portrait_xiaoyu',
          text: '“干得漂亮杨间！你单枪匹马把1号【黄金特勤战车】开出七中了！刚刚收到北面【福仁商场(36,16)】的求救电话，你的同学王珊珊正被换头鬼困在里面！”',
        },
      ],
    },
  ],

  // ==================== 第一幕副本②：福仁商场无头死域（杨间独行 1v1） ====================
  furenShanshanTalk: [
    {
      op: 'say',
      speaker: '王珊珊（七中同学）',
      portrait: 'portrait_shanshan',
      text: '“杨间！只有你一个人敢进来救我……从七中逃出来后，我脖子上就多了一道洗不掉的青黑婴儿手掌印，而且整座商场的无头假人全都在往中庭聚集！”',
    },
    {
      op: 'say',
      speaker: '杨间',
      portrait: 'battle_kain',
      text: '抓紧这片黄金隔绝箔待在试衣间别出声。我去东南侧配电室拉合监控总闸，把三楼那只【换头鬼主】单独引出来解决！',
    },
    { op: 'setFlag', flag: 'shanshanFound', value: true },
  ],

  mallSwitchEvent: [
    { op: 'sfx', name: 'confirm' },
    { op: 'flash', color: 'rgba(255, 58, 72, 0.55)', duration: 0.4 },
    { op: 'setFlag', flag: 'mallPowerOn', value: true },
    {
      op: 'say',
      speaker: '系统',
      text: '⚡ 咔嚓！福仁商场应急红光照明已强制合闸——北侧三楼假人中庭(13,4)的封锁卷帘门缓缓升起，那道摩天无头黑影显露真身！',
    },
  ],

  furenMallBossEvent: [
    { op: 'sfx', name: 'alert' },
    {
      op: 'cg',
      cgId: 'cg_furen_mall',
      lines: [
        '应急红光刺破福仁商场死寂的中庭，满地断裂的无头塑料模特齐刷刷转向门口——扶梯尽头，一道数米高的无头漆黑鬼影正提着一颗惨白假人头颅逼近！',
        '杨间独自站在空旷血红的商城大厅中央，缓缓抬起右手，手背上第二只鬼眼睁开：“能对付鬼的只有鬼——既然鬼眼迟早复苏，今天我就独自吞下你的残影！”',
      ],
    },
    {
      op: 'battle',
      enemies: ['headless_fiend'],
      bg: 'bunker',
      onWin: [
        { op: 'setFlag', flag: 'furenCleared', value: true },
        { op: 'flash', color: 'rgba(195, 24, 48, 0.72)', duration: 0.55 },
        { op: 'sfx', name: 'heal' },
        {
          op: 'say',
          speaker: '王珊珊',
          portrait: 'portrait_shanshan',
          text: '“脖子上的冰冷窒息感消失了……杨间，你额头的红光刚才盖住了那道鬼婴手掌印！”',
        },
        {
          op: 'say',
          speaker: '杨间',
          portrait: 'battle_kain',
          text: '我用鬼眼篡改了鬼奴印的归属，又把换头鬼残缺的无头黑影压进了脚下阴影里。你先回观江安全屋躲好——接下来我要去西北【黄岗村】打开鬼棺，救出失踪的刑警冯全！',
        },
        {
          op: 'say',
          speaker: '系统',
          text: '★ 第一幕孤狼试炼完结！达成【无头鬼影初驾驭】！杨间永久获得：HP上限 +32、攻击 +14、速度 +3、灵异媒介 +12！（可回联络处领取 2,200 G 悬赏金！）',
        },
      ],
    },
  ],

  shanshanSafeHouse: [
    {
      op: 'say',
      speaker: '王珊珊',
      portrait: 'portrait_shanshan',
      text: '“杨间，自从你用鬼眼覆盖了我的鬼奴印，我偶尔能感应到城外青黑阴霾的流向……无论过去多少年，只要你需要，我都会替你守着观江小区。”',
    },
  ],

  // ==================== 第二幕：黄岗古村遗像解谜 & 救出【冯全】入队！ ====================
  yanLiEvent: [
    {
      op: 'say',
      speaker: '鬼血驭鬼者 严力',
      text: '古村破屋角落里，浑身渗血的驭鬼者严力靠墙喘息：“杨间……城西南【小强俱乐部】的王小强和叶枫为了抢夺灵异资源把我逼进了黄岗村……”',
    },
    {
      op: 'say',
      speaker: '鬼血驭鬼者 严力',
      text: '“失踪三个月的老刑警【冯全】就困在血色鬼棺里！想救他开棺，必须先去村北【东西两座黑白遗像堂】校准活人与鬼的差额……这几支鬼血镇静剂你拿去！”',
    },
    { op: 'sfx', name: 'heal' },
    { op: 'setFlag', flag: 'yanLiMet', value: true },
    { op: 'giveItem', itemId: 'med_pack', count: 3 },
    { op: 'giveGold', amount: 400 },
    {
      op: 'say',
      speaker: '系统',
      text: '★ 接受了严力的临终托付：获得【鬼血镇静注射剂 x3】与资助金 +400 G！',
    },
  ],

  mourningWestEvent: [
    { op: 'sfx', name: 'confirm' },
    { op: 'setFlag', flag: 'shrineWestSolved', value: true },
    {
      op: 'say',
      speaker: '西宅黑白遗像龛',
      text: '🕯 你点燃半截白鬼烛倒映在遗像玻璃上，将遗像中“多出来的一道鬼影”重新封回画框——西侧灵堂的死人注视消散了！（遗像差额校准：西堂完成）',
    },
  ],

  mourningEastEvent: [
    { op: 'sfx', name: 'confirm' },
    { op: 'setFlag', flag: 'shrineEastSolved', value: true },
    {
      op: 'say',
      speaker: '东宅黑白遗像龛',
      text: '🕯 你张开二层鬼域隔绝了东宅灵堂的落单诅咒，使屋内活人与遗像数目严格对称——笼罩血色鬼棺的无形封锁彻底松动了！（遗像差额校准：东堂完成）',
    },
  ],

  huanggangCoffinEvent: [
    {
      op: 'cg',
      cgId: 'cg_huanggang_coffin',
      lines: [
        '惨白纸灯笼在祠堂阴风中轻晃，朱漆斑驳的血色鬼棺轰然滑开一道缝隙，漆黑鬼手退去的同时，浓稠灰青色的【鬼雾】与阴冷【坟土】从棺内喷涌而出！',
        '“整个黄岗村本身就是一只无解的鬼！凑齐活人与鬼的差额逼它主动让位——不仅完整的无头鬼影归我，棺材里的人也活下来了！”',
      ],
    },
    {
      op: 'say',
      speaker: '鬼雾刑警 冯全',
      portrait: 'portrait_fengquan',
      text: '“咳咳……我在鬼棺里靠坟土吊命熬了整整三个月，没想到竟被你一个新人勘破了黄岗村的差额铁律！我体内鬼雾快到复苏极限，必须立刻撤回总部休养——这袋死人坟土和黄金封魔囊留给你防身，将来中山市若再碰面，我欠你一条命！”',
    },
    {
      op: 'say',
      speaker: '杨间',
      portrait: 'battle_kain',
      text: '保重，冯全。鬼棺里的无头鬼影压制法我已经摸透了——接下来我一个人去市郊池塘(10,19)收容【4444号灵异公交】，再杀去城西南【小强俱乐部】找王小强算账！',
    },
    { op: 'sfx', name: 'heal' },
    { op: 'setFlag', flag: 'coffinInspected', value: true },
    { op: 'setFlag', flag: 'linRecruited', value: true },
    { op: 'giveGear', equipId: 'alloy_wrench' },
    { op: 'giveItem', itemId: 'gold_seal_bag', count: 2 },
    { op: 'giveItem', itemId: 'sp_plate', count: 2 },
    {
      op: 'say',
      speaker: '系统',
      text: '★ 第二幕突破！成功救出失踪刑警【冯全】（已撤回总部休养）！获赠【坟土封棺·死人土】、【液态黄金封魔囊 x2】与【24K应急黄金封隔板 x2】，杨间鬼域进阶至【二层鬼域】！（总部已紧急空降【王小明教授】抵达观江安全屋实验室，回安全屋可领取实验补给！）',
    },
  ],

  ghostBusExcavatedCg: [
    {
      op: 'cg',
      cgId: 'cg_ghost_bus',
      lines: [
        '伴随着令人牙酸的气刹轰鸣，亮着猩红【4444】LED灯牌的老旧公交车撞破青黑色浓雾缓缓停靠，昏暗车窗内映出一双双麻木死寂的血红瞳孔。',
        '“司机早已死去，车在按规则行驶——把这辆 4444 号灵异公交编入车队！从现在起，大昌市公路上的任何鬼奴都挡不住我们的撞击！”',
      ],
    },
    {
      op: 'say',
      speaker: '系统',
      text: '★ 传奇灵异载具【灵异公交·4444号】已正式编入车队！（搭载【4444公交 · 鬼域死机撞击】与【敲门鬼录音 · 声纹扩音阵列】，按 X 可随时切换驾驶！）',
    },
  ],

  // ==================== 第三幕：小强俱乐部防空金库 ====================
  yeFengGateEvent: [
    { op: 'sfx', name: 'alert' },
    {
      op: 'say',
      speaker: '俱乐部王牌打手 叶枫',
      text: '“站住杨间！小强俱乐部在大昌市的生意轮不到你插手——尝尝我身上鬼衣与鬼齿的双重撕咬吧！”',
    },
    {
      op: 'battle',
      enemies: ['rogue_turret', 'boom_crawler'],
      bg: 'bunker',
      onWin: [
        { op: 'setFlag', flag: 'yeFengDefeated', value: true },
        { op: 'giveGold', amount: 550 },
        {
          op: 'say',
          speaker: '杨间',
          portrait: 'battle_kain',
          text: '严力的账先收一半利息。继续往北推进，王小强就在防空金库最深处！',
        },
      ],
    },
  ],

  xiaoqiangBossEvent: [
    { op: 'sfx', name: 'alert' },
    {
      op: 'cg',
      cgId: 'cg_xiaoqiang_club',
      lines: [
        '防空金库的合金大门轰然洞开，王小强撕开染血大衣狂笑不止——一具森白恐怖的寄生鬼骷髅正从他破开的胸腔里探出骨爪！',
        '“就算我哥王小明看重你又怎样？我有打不死的鬼骷髅护体，今天就把你们连人带车埋在这座金库里！！”',
      ],
    },
    {
      op: 'say',
      speaker: '刺青驭鬼者 张韩',
      portrait: 'portrait_zhanghan',
      text: '杨间小心！王小强胸口那只寄生鬼骷髅在濒死时会强行缝合躯体回血，用【无头鬼影压制】或【液态黄金封魔囊】可以直接封死它的死骨再生！',
    },
    {
      op: 'battle',
      enemies: ['wang_xiaoqiang', 'sand_scorpion'],
      bg: 'bunker',
      onWin: [
        { op: 'setFlag', flag: 'xiaoqiangDefeated', value: true },
        { op: 'flash', color: 'rgba(255, 215, 90, 0.72)', duration: 0.55 },
        { op: 'sfx', name: 'heal' },
        { op: 'giveGear', equipId: 'pulse_rifle' },
        {
          op: 'say',
          speaker: '杨间',
          portrait: 'battle_kain',
          text: '寄生鬼骷髅已被黄金焊死关押。金库暗格里锁着总部封存的奇物【鬼影共鸣·猩红鬼域】，还有指向城东北【民国古宅】的线索——回安全屋看一眼王小明的反应，再去古宅了结赵开明！',
        },
        {
          op: 'say',
          speaker: '系统',
          text: '★ 第三幕完结！成功覆灭小强俱乐部！获得【鬼影共鸣·猩红鬼域】（已入武具箱），全队攻击 +10、驾驶 +6、灵异媒介 +15！（回观江找王小明可触发兄弟死讯对手戏！）',
        },
      ],
    },
  ],

  // ==================== 第四幕：民国古宅 · 头七复活 & 唤醒【死机无头鬼影】入队！ ====================
  mansionNoteEvent: [
    {
      op: 'say',
      speaker: '民国驭鬼者手札',
      text: '泛黄的线装手札记载：“古宅主堂供奉着一面可映照亡魂的【民国鬼镜】与一根悬梁【鬼绳】。偏厅金匣封存着老夫留下的【百衲寿衣】，切忌被心怀执念之人闯入……”',
    },
  ],

  zhaoKaimingBossEvent: [
    { op: 'sfx', name: 'alert' },
    {
      op: 'say',
      speaker: '内鬼刑警 赵开明',
      portrait: 'enemy_zhao_kaiming',
      text: '铜镜主堂前，双目赤红的赵开明抬起布满红线的手惨笑，背后许愿鬼的黑影张开了嘴：“杨间！你为什么要挡我的路？！那只【许愿鬼】答应过我，只要让饿死鬼吃掉整座大昌市，我死去的妻女就会全部复活！！”',
    },
    {
      op: 'say',
      speaker: '杨间',
      portrait: 'battle_kain',
      text: '赵开明，向厉鬼许愿从头到尾都是索命骗局！你为了一己执念把几百万人拖进青黑死城，今天就在这座古宅里做个了断！！',
    },
    {
      op: 'battle',
      enemies: ['zhao_kaiming', 'boom_crawler'],
      bg: 'mansion',
      onWin: [
        { op: 'setFlag', flag: 'zhaoConfronted', value: true },
        { op: 'sfx', name: 'shock' },
        {
          op: 'say',
          speaker: '内鬼刑警 赵开明',
          text: '“不……骗子！你们全是骗子！！” 随着许愿鬼的反噬红线骤然收紧，赵开明绝望地倒在血泊中；而杨间连番极限催动鬼眼，体内的厉鬼复苏也在这一刻逼近了崩溃临界点！',
        },
        {
          op: 'cg',
          cgId: 'cg_hanging_revival',
          lines: [
            '生机断绝之际，杨间毅然按照人皮纸最疯狂的推演，揭开民国铜镜黑布，踏上木凳将脖颈主动套入梁上鬼绳——任由窒息与死亡降临！',
            '头七之夜，铜镜鬼手、夺命鬼绳、无头鬼影与猩红鬼眼在尸身上剧烈交锋死机——刹那间滔天红芒冲破古宅，杨间自生死与梦魇的夹缝中睁眼复苏！',
          ],
        },
        {
          op: 'say',
          speaker: '死机无头鬼影',
          portrait: 'battle_bolt',
          text: '“咔……嚓……” 伴随着头七还魂撕开的生死裂隙，一道颈悬麻绳鬼绳、通体漆黑的无头黑影从杨间脚下缓缓直立而起，在鬼眼红光压制下彻底陷入【死机】状态！',
        },
        {
          op: 'say',
          speaker: '杨间',
          portrait: 'battle_kain',
          text: '鬼眼、鬼绳、无头鬼影三鬼死机平衡已成，【五层鬼域】终于彻底觉醒！张韩，去古宅外东北废墟(41,11)挖出【棺材钉发射架】，该去北城终结饿死鬼了！',
        },
        { op: 'setFlag', flag: 'boltRecruited', value: true },
        { op: 'recruit', memberId: 'bolt' },
        { op: 'healParty' },
        {
          op: 'say',
          speaker: '系统',
          text: '★ 第四幕史诗突破！达成【头七三鬼死机平衡】，解锁【五层鬼域】并唤醒【死机无头鬼影 (Lv.7)】并肩作战！（杨间 + 张韩 + 死机无头鬼影完全体集结！）',
        },
      ],
    },
  ],

  // ==================== 第五幕：五秒计划 · 决战 S 级饿死鬼 ====================
  kronosEncounter: [
    { op: 'sfx', name: 'alert' },
    {
      op: 'say',
      speaker: 'S级源头 · 饿死鬼',
      portrait: 'enemy_kronos_boss',
      text: '浓稠如墨的青黑色阴霾在北城核心翻涌如海！身穿破烂寿衣、腹缠阴霾与无数苍白鬼手的 S 级毁灭源头——【饿死鬼】踏着死寂长街缓缓抬头！',
    },
    {
      op: 'say',
      speaker: '总部首席教授 王小明（通讯）',
      portrait: 'portrait_wangxiaoming',
      text: '杨间，最终推演数据已同步：S 级源头饿死鬼约 2400 HP，半血必定触发【鬼婴回音复苏 (+320 HP)】——先用【鬼影死机压制】或【液态黄金封魔囊】锁死它的自愈，再用五层鬼域与棺材钉一击钉死！',
    },
    {
      op: 'choice',
      prompt: '第五幕终局之战：直面 S 级毁灭源头【饿死鬼】，是否立即启动“五秒计划”？',
      options: [
        {
          label: '启动“五秒计划”——五层鬼域撕裂苍穹，三车齐射钉死源头！！',
          steps: [
            {
              op: 'battle',
              enemies: ['kronos_boss'],
              bg: 'desert',
              onWin: [
                { op: 'setFlag', flag: 'kronosDefeated', value: true },
                { op: 'flash', color: 'rgba(255, 58, 72, 0.85)', duration: 0.65 },
                {
                  op: 'cg',
                  cgId: 'cg_five_sec_plan',
                  lines: [
                    '“给我五秒钟——五层鬼域，开！！” 滔天红芒如神罚之剑将笼罩大昌市的青黑阴霾一劈为二，整座死城的时间与空间在红光走廊中瞬间凝滞！',
                    '跨越一千米的雷霆轨迹，那枚染血斑驳的锈迹棺材钉精准贯穿了四阶段饿死鬼的眉心——源头轰然死机，久违的阳光终于洒满了大昌市的街头！',
                  ],
                },
                {
                  op: 'say',
                  speaker: '总部首席教授 王小明（通讯）',
                  portrait: 'portrait_wangxiaoming',
                  text: '……成功了。笼罩大昌市的青黑色阴霾正在消散，总部特勤组已运来百吨纯金容器，这起 S 级灭城事件确实被你亲手关押了。',
                },
                {
                  op: 'say',
                  speaker: '接线员 刘小雨',
                  portrait: 'portrait_xiaoyu',
                  text: '“呜呜……杨间你真的守住了整座大昌市！总部已经批下了 12,000 G 最高黄金悬赏配额与队长计划提名，快回观江安全屋找我领奖庆功吧！”',
                },
                {
                  op: 'say',
                  speaker: '刺青驭鬼者 张韩',
                  portrait: 'portrait_zhanghan',
                  text: '当初脱离小强俱乐部跟着杨队果然赌对了……连 S 级饿死鬼都被一钉锁死！回观江安全屋吧，张伟父子怕是早就摆好庆功宴等我们回去了！（第一卷五幕长篇完美通关！）',
                },
              ],
            },
          ],
        },
        {
          label: '暂缓总攻：先确认集齐张韩、死机无头鬼影与纯金封魔补给再来',
          steps: [
            {
              op: 'say',
              speaker: '杨间',
              portrait: 'battle_kain',
              text: '不急于一时。先确保队伍与三台载具状态全满，并备足【液态纯金封魔弹】与【棺材钉巨炮】，再一击定胜负。',
            },
          ],
        },
      ],
    },
  ],
};
