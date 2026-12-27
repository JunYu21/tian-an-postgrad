import type { DocType, Subject } from './types';

export interface SeedDoc {
  id: string;
  title: string;
  type: DocType;
  subject: Subject;
  description: string;
  content_text: string;
}

export const SEED_DOCS: SeedDoc[] = [
  {
    id: 'seed-math-c1',
    title: '高等数学 · 极限与连续核心笔记',
    type: 'courseware',
    subject: 'math',
    description: '函数极限的常用方法、两个重要极限、等价无穷小与连续性判定。',
    content_text: `# 极限与连续核心笔记

> 适用：高等数学第一轮复习。先记方法，再用题目校准。

## 一、极限存在的三个基本工具

1. **夹逼准则**：若在去心邻域内 g(x) ≤ f(x) ≤ h(x)，且 g(x)、h(x) 都趋于 A，则 f(x) 也趋于 A。出现 n 项和、根式放缩时优先考虑。
2. **单调有界准则**：单调增且有上界（或单调减且有下界）的数列必收敛。递推数列题的标准入口。
3. **两个重要极限**：lim(x→0) sinx/x = 1；lim(x→∞) (1 + 1/x)^x = e。变形时先凑出结构，再替换。

## 二、等价无穷小（x → 0）

- sin x ~ x，tan x ~ x，arcsin x ~ x，arctan x ~ x
- 1 - cos x ~ x²/2
- ln(1 + x) ~ x，e^x - 1 ~ x
- (1 + x)^a - 1 ~ ax

注意：等价无穷小通常只能在乘除因子中直接替换，加减项中替换要谨慎，最好先通分或泰勒展开。

## 三、间断点的分类

- **第一类间断点**：左右极限都存在。左右极限相等为可去间断点；不相等为跳跃间断点。
- **第二类间断点**：左右极限至少有一个不存在。常见的有无穷间断点与振荡间断点。

## 四、闭区间上连续函数的性质

最值定理、有界性定理、零点定理、介值定理。证明方程有根时，优先构造辅助函数并验证端点异号。

## 五、易错提醒

1. 使用洛必达法则前，先确认是 0/0 或 ∞/∞ 型，并且分子分母在去心邻域内可导。
2. 极限式中出现根式差，先有理化，不要直接令无穷小为 0。
3. 分段函数在分界点处讨论连续性，必须分别计算左极限、右极限和函数值。`,
  },
  {
    id: 'seed-math-c2',
    title: '线性代数 · 特征值与特征向量',
    type: 'courseware',
    subject: 'math',
    description: '特征值求法、特征向量、相似对角化条件与实对称矩阵。',
    content_text: `# 特征值与特征向量

## 一、定义与求法

设 A 是 n 阶方阵，若存在数 λ 和非零向量 x，使 Ax = λx，则称 λ 是 A 的特征值，x 是对应的特征向量。

求法分三步：

1. 写出特征多项式 |λE - A|，令其等于 0，解出全部特征值；
2. 对每个特征值 λ，解齐次方程组 (λE - A)x = 0；
3. 取基础解系作为线性无关的特征向量。

## 二、常用性质

- 特征值之和等于矩阵的迹 tr(A)；
- 特征值之积等于行列式 |A|；
- 不同特征值对应的特征向量线性无关；
- k 重特征值最多对应 k 个线性无关的特征向量。

## 三、相似对角化

n 阶矩阵 A 可对角化的充要条件是 A 有 n 个线性无关的特征向量。充分条件：A 有 n 个互不相同的特征值；或 A 是实对称矩阵。

若 P⁻¹AP = Λ，则 P 的列向量是 A 的特征向量，Λ 的对角元按相同顺序排列特征值。

## 四、实对称矩阵

实对称矩阵的特征值全是实数，不同特征值对应的特征向量相互正交，并且一定可以正交对角化。求正交矩阵 Q 时，需要对同一特征值的特征向量组做施密特正交化，再单位化。`,
  },
  {
    id: 'seed-math-e1',
    title: '高等数学 · 极限计算专项练习',
    type: 'exercise',
    subject: 'math',
    description: '8 道极限题，覆盖等价无穷小、洛必达、夹逼与递推数列。',
    content_text: `# 极限计算专项练习

> 建议闭卷完成，再对照解析。每道题先写“题型入口”，再动笔。

## 题目

1. 求 lim(x→0) (1 - cos x) / x²。
2. 求 lim(x→0) (tan x - sin x) / x³。
3. 求 lim(x→0) (e^(2x) - 1 - 2x) / x²。
4. 求 lim(x→∞) (1 + 2/x)^x。
5. 设 x₁ = 1，xₙ₊₁ = √(2 + xₙ)，证明 {xₙ} 收敛并求极限。
6. 求 lim(n→∞) (1/√(n²+1) + 1/√(n²+2) + … + 1/√(n²+n))。
7. 求 lim(x→0) (ln(1 + x) - x) / x²。
8. 讨论 f(x) = (x² - 1)/(x² - 3x + 2) 在 x = 1 与 x = 2 处的间断点类型。

## 解析

**第 1 题**　1 - cos x ~ x²/2，所以原式 = 1/2。

**第 2 题**　tan x - sin x = tan x (1 - cos x) ~ x · x²/2 = x³/2，所以原式 = 1/2。不要分别把 tan x 和 sin x 都替换成 x 后得到 0。

**第 3 题**　用泰勒展开：e^(2x) = 1 + 2x + 2x² + o(x²)，所以原式 = 2。若用洛必达，需要求导两次。

**第 4 题**　原式 = lim(x→∞) [(1 + 2/x)^(x/2)]² = e²。

**第 5 题**　先用归纳法证明有界：xₙ < 2；再证单调：xₙ₊₁² - xₙ² = 2 + xₙ - xₙ² = -(xₙ - 2)(xₙ + 1) > 0。由单调有界准则收敛。设极限为 A，则 A = √(2 + A)，解得 A = 2（舍去 -1）。

**第 6 题**　夹逼。n 项中每一项都介于 1/√(n²+n) 与 1/√(n²+1) 之间。两端极限都为 1，所以原式 = 1。

**第 7 题**　ln(1 + x) = x - x²/2 + o(x²)，所以原式 = -1/2。

**第 8 题**　因式分解得 f(x) = (x - 1)(x + 1) / [(x - 1)(x - 2)]。x → 1 时极限为 -2，x = 1 是可去间断点；x → 2 时函数趋于无穷，x = 2 是无穷间断点（第二类）。`,
  },
  {
    id: 'seed-math-e2',
    title: '线性代数 · 特征值计算练习',
    type: 'exercise',
    subject: 'math',
    description: '特征值、特征向量与对角化的 6 道基础题。',
    content_text: `# 特征值计算练习

1. 求 A = [[2, 1], [1, 2]] 的特征值与特征向量，并写出可逆矩阵 P 使 P⁻¹AP 为对角矩阵。
2. 已知 3 阶矩阵 A 的特征值为 1、2、-1，求 |A|、tr(A) 以及 |A² + E|。
3. 判断 A = [[1, 1], [0, 1]] 是否可以相似对角化，并说明理由。
4. 设 A 是 3 阶实对称矩阵，特征值为 1、1、-2，属于 -2 的特征向量为 (1, 1, -1)ᵀ，求属于 1 的特征向量应满足的条件。
5. 若 A² = A，证明 A 的特征值只能是 0 或 1。
6. 已知 A 与 B 相似，证明 |A| = |B| 且 tr(A) = tr(B)。

## 答案要点

1. 特征多项式 (2 - λ)² - 1 = 0，λ = 1 或 3。λ = 1 对应 (1, -1)ᵀ，λ = 3 对应 (1, 1)ᵀ。P = [[1, 1], [-1, 1]]，对角矩阵 diag(1, 3)。
2. |A| = 1 × 2 × (-1) = -2；tr(A) = 2；A² 的特征值为 1、4、1，所以 A² + E 的特征值为 2、5、2，行列式为 20。
3. 不能。二重特征值 λ = 1 对应的 (E - A) 秩为 1，基础解系只有 1 个向量，线性无关特征向量不足 2 个。
4. 实对称矩阵不同特征值的特征向量正交，所以满足 x₁ + x₂ - x₃ = 0，该平面内任取两个线性无关向量即可。
5. 设 Ax = λx（x ≠ 0），则 A²x = λ²x；又 A²x = Ax = λx，所以 (λ² - λ)x = 0，λ = 0 或 1。
6. 由 P⁻¹AP = B，相似矩阵有相同的特征多项式，因此行列式与迹都相同。`,
  },
  {
    id: 'seed-english-c1',
    title: '考研英语 · 长难句拆解方法',
    type: 'courseware',
    subject: 'english',
    description: '找主干、识别从句、处理非谓语与插入语的系统步骤。',
    content_text: `# 长难句拆解方法

> 长难句不是“翻译题”，而是“找主干题”。先确定谁在做什么，再处理修饰成分。

## 一、四步拆解法

1. **圈出谓语动词**：先找有限动词，再排除从句中的谓语、非谓语动词 to do / doing / done。
2. **锁定主干**：主语 + 谓语 + 宾语/表语。主干通常很短，其余多为修饰。
3. **切分修饰**：介词短语、定语从句、状语从句、同位语从句、插入语分别用括号标出。
4. **回读整合**：先直译主干，再把修饰成分按中文语序放回。

## 二、常见信号词

- 定语从句：which、that、who、whose、where、when；紧跟在名词后，翻译时通常前置。
- 同位语从句：that 跟在 fact、idea、news、belief 等抽象名词后，解释其内容。
- 状语从句：because、although、while、whereas、if、unless、so that。
- 插入语：两个逗号或破折号之间的成分，可先跳过。
- 非谓语：doing 表主动或进行，done 表被动或完成，to do 表目的或将来。

## 三、真题式例句

**例句**：The idea that people should be able to choose their own working hours, which was once considered radical, has gained wide acceptance among employers.

拆解：主干是 The idea has gained wide acceptance。that people should be able to choose their own working hours 是同位语从句，解释 idea；which was once considered radical 是非限制性定语从句，修饰前面的“人们可以自主选择工作时间”这一想法；among employers 是状语。

参考译文：人们应当能够自主选择工作时间，这一想法曾被视为激进，如今已在雇主中得到广泛接受。

## 四、训练建议

每天精拆 2 个真题长句：第一天只划主干，第二天补修饰，第三天尝试复述句意。不要逐词硬译，也不要把从句和主干并列成三个碎句。`,
  },
  {
    id: 'seed-english-c2',
    title: '考研英语 · 写作高频句型与替换',
    type: 'courseware',
    subject: 'english',
    description: '大作文与小作文的实用句型、逻辑连接与低分词替换。',
    content_text: `# 写作高频句型与替换

## 一、开头段：描述现象

- With the rapid development of society, ... has become a topic of growing concern.
- A recent survey reveals that an increasing number of people tend to ...
- What the chart clearly shows is that ...

## 二、主体段：分析原因与影响

- There are several factors contributing to this phenomenon. First and foremost, ...
- Another factor that cannot be ignored is that ...
- This trend, if left unchecked, may give rise to a series of problems, ranging from ... to ...

## 三、结尾段：提出建议

- It is high time that we attached greater importance to ...
- Both individuals and society should make joint efforts to ...
- Only in this way can we expect a more promising future.

## 四、词汇升级（准确优先）

- important → significant / crucial
- think → hold the view that / argue that
- more and more → an increasing number of
- help → contribute to / be conducive to
- solve → address / tackle
- show → demonstrate / illustrate

## 五、小作文格式提醒

书信开头根据收信人身份选择 Dear Sir or Madam 或 Dear Professor Li；结尾用 Yours sincerely 或 Yours faithfully。告示 Notice 需要标题、正文和落款，正文第一句直接说明目的，不必堆砌套话。`,
  },
  {
    id: 'seed-english-e1',
    title: '考研英语 · 长难句精练 10 句',
    type: 'exercise',
    subject: 'english',
    description: '选自阅读常见句式，练习主干识别与中文表达。',
    content_text: `# 长难句精练 10 句

先划出主干，再翻译全句。

1. What matters most is not the number of books we read, but whether we can turn what we read into our own thinking.
2. People who are used to multitasking often find it hard to concentrate on a single task for a long time.
3. Although technology has made it easier to stay connected, many people report feeling more isolated than ever.
4. The belief that hard work alone guarantees success has been challenged by a growing body of research.
5. Faced with an overwhelming amount of information, readers need to develop the ability to distinguish facts from opinions.
6. It is not what you say but how you say it that often determines whether others accept your idea.
7. Those who fail to plan their time carefully are more likely to feel anxious when deadlines approach.
8. While some argue that online courses are less effective, others believe they offer flexibility that traditional classrooms cannot match.
9. The question of whether universities should focus more on practical skills remains a subject of heated debate.
10. Having realized that his approach was flawed, the researcher decided to redesign the experiment from scratch.

## 参考要点

1. 主语从句 What matters most；not ... but ... 结构；宾语从句 what we read。
2. 主干 People often find it hard to concentrate；who are used to multitasking 是定语从句；it 是形式宾语，真正宾语是 to concentrate...。
3. Although 引导让步状语从句；it 是形式宾语；than ever 比较状语。
4. 主干 The belief has been challenged；that 引导同位语从句；by a growing body of research 是状语。
5. Faced with... 过去分词短语作状语；主干 readers need to develop the ability；to distinguish... 修饰 ability。
6. 强调句 It is ... that ...；主语是 what you say 与 how you say it；whether 引导宾语从句。
7. 主干 Those are more likely to feel anxious；who fail to plan their time carefully 是定语从句；when deadlines approach 是时间状语从句。
8. While 表对比；that online courses are less effective 是宾语从句；that traditional classrooms cannot match 是定语从句，修饰 flexibility。
9. 主干 The question remains a subject；of whether... 是介词后的宾语从句；of heated debate 修饰 subject。
10. Having realized... 现在分词的完成式作状语；that his approach was flawed 是宾语从句；主干 the researcher decided to redesign the experiment。`,
  },
  {
    id: 'seed-english-e2',
    title: '考研英语 · 写作句型改错练习',
    type: 'exercise',
    subject: 'english',
    description: '常见语法与搭配错误，共 8 题。',
    content_text: `# 写作句型改错练习

找出每句中的错误并改正。

1. With the development of society, more and more people pay attention on mental health.
2. It is high time that we take action to protect the environment.
3. The number of students who choose to study abroad are increasing.
4. Although he worked hard, but he still failed the exam.
5. Only by working together we can overcome the difficulty.
6. The reason why he was late is because he missed the bus.
7. Comparing with traditional books, e-books are more convenient.
8. People are easy to be influenced by advertisements.

## 答案与解析

1. pay attention **to** mental health。attention 后接介词 to。
2. we **took** action 或 we **should take** action。It is high time that 从句用过去式或 should + 动词原形。
3. **is** increasing。the number of + 复数名词作主语，谓语用单数。
4. 去掉 but。although 不能与 but 连用。
5. Only by working together **can we** overcome the difficulty。only + 状语置于句首，主句部分倒装。
6. is **that** he missed the bus。The reason why ... is that ... 是规范搭配。
7. **Compared** with traditional books...。compare 与主语 e-books 是被动关系，用过去分词作状语。
8. People **are easily influenced** by advertisements。be easy to do 的主语通常是动作的执行者，此处应改用副词 easily 修饰被动语态。`,
  },
  {
    id: 'seed-politics-c1',
    title: '考研政治 · 唯物辩证法核心框架',
    type: 'courseware',
    subject: 'politics',
    description: '两大特征、三大规律、五对范畴与矛盾分析法。',
    content_text: `# 唯物辩证法核心框架

## 一、总特征

1. **联系的普遍性**：事物内部各要素、事物之间相互影响、相互制约。方法论要求用联系的观点看问题。
2. **发展的永恒性**：发展的实质是新事物的产生和旧事物的灭亡。新事物符合客观规律，具有强大生命力和远大前途。

## 二、三大规律

- **对立统一规律**：唯物辩证法的实质和核心。矛盾具有同一性和斗争性，二者相互联结；矛盾是事物发展的根本动力。
- **量变质变规律**：量变是质变的必要准备，质变是量变的必然结果，量变和质变相互渗透。方法论：重视积累，防微杜渐，抓住时机促成飞跃。
- **否定之否定规律**：辩证否定是事物的自我否定，实质是“扬弃”，方向是前进上升，道路是曲折的。

## 三、五对基本范畴

原因与结果、必然与偶然、可能与现实、现象与本质、内容与形式。每对范畴都体现对立统一关系。

## 四、矛盾分析法

- **矛盾的普遍性与特殊性**：共性与个性、绝对与相对的关系，是关于事物矛盾问题的精髓。要求具体问题具体分析。
- **主要矛盾与次要矛盾**：主要矛盾在事物发展中处于支配地位、起决定作用；要抓重点，同时统筹兼顾。
- **矛盾的主要方面与次要方面**：事物的性质主要由主要矛盾的主要方面决定；要分清主流和支流。

## 五、常见材料分析题入口

看到“既要……又要……”“统筹兼顾”，优先联系两点论与重点论的统一；看到“因地制宜”“量体裁衣”，优先联系具体问题具体分析；看到“循序渐进”“防微杜渐”，优先联系量变质变规律。`,
  },
  {
    id: 'seed-politics-e1',
    title: '考研政治 · 马原选择题易错点训练',
    type: 'exercise',
    subject: 'politics',
    description: '10 道单项选择，聚焦唯物论与辩证法易混表述。',
    content_text: `# 马原选择题易错点训练

1. 物质的唯一特性是（ ）。A. 运动性 B. 客观实在性 C. 可知性 D. 多样性
2. “人不能两次踏进同一条河流”与“人一次也不能踏进同一条河流”的区别在于（ ）。A. 是否承认运动的绝对性 B. 是否承认静止的相对性 C. 是否承认时空的客观性 D. 是否承认规律的可知性
3. 意识是（ ）。A. 人脑的分泌物 B. 人脑对客观存在的主观映象 C. 独立于物质的实体 D. 主观自生的
4. 矛盾的普遍性和特殊性的关系是（ ）。A. 整体和部分的关系 B. 共性和个性的关系 C. 多数和少数的关系 D. 本质和现象的关系
5. “牵牛要牵牛鼻子”体现的哲理是（ ）。A. 要抓住主要矛盾 B. 要分清主流和支流 C. 要具体问题具体分析 D. 要坚持一分为二
6. 质量互变规律揭示了（ ）。A. 事物发展的方向和道路 B. 事物发展的源泉和动力 C. 事物发展的状态和形式 D. 事物联系的内容和形式
7. 辩证否定的实质是（ ）。A. 全盘否定 B. 扬弃 C. 循环往复 D. 外力推动
8. 实践是认识的基础，主要表现在（ ）。①实践是认识的来源 ②实践是认识发展的动力 ③实践是检验认识真理性的唯一标准 ④实践是认识的目的。A. ①②③ B. ①②④ C. ②③④ D. ①②③④
9. “一把钥匙开一把锁”说明（ ）。A. 矛盾具有普遍性 B. 矛盾具有特殊性 C. 事物是普遍联系的 D. 量变引起质变
10. 下列属于主观唯心主义观点的是（ ）。A. 气者，理之依也 B. 心外无物 C. 道生一，一生二 D. 形存则神存

## 答案与解析

1. B。客观实在性是物质的唯一特性，运动是物质的根本属性。
2. B。前者承认相对静止，后者否认相对静止，陷入相对主义狡辩论。
3. B。意识是物质世界长期发展的产物，是人脑的机能，是对客观存在的主观映象。
4. B。共性与个性、绝对与相对的关系是矛盾问题的精髓。
5. A。抓关键、抓重点体现主要矛盾原理。
6. C。对立统一规律揭示源泉和动力，否定之否定规律揭示方向和道路，质量互变规律揭示状态和形式。
7. B。辩证否定是“扬弃”，既克服又保留。
8. D。实践是认识的来源、动力、检验标准、目的，四者均正确。
9. B。不同事物有不同矛盾，要求具体问题具体分析。
10. B。“心外无物”把人的主观精神当作世界的本原。A、C 属于古代朴素唯物主义，D 属于形神相即的朴素唯物主义观点。`,
  },
  {
    id: 'seed-major-c1',
    title: '专业课示例 · 数据结构核心考点',
    type: 'courseware',
    subject: 'major',
    description: '示例资料，可替换为你的目标院校专业课内容：线性表、树、图、排序。',
    content_text: `# 数据结构核心考点（示例）

> 这是专业课示例资料，用来演示分屏阅读与资料检索。上传你自己的院校资料后可以删除它。

## 一、线性表

- 顺序表支持随机存取，插入删除平均移动约 n/2 个元素。
- 单链表查找需要 O(n)，已知前驱时插入删除为 O(1)。
- 栈是后进先出的线性表；队列是先进先出。循环队列判满常用 (rear + 1) % m == front。

## 二、树与二叉树

- 二叉树第 i 层最多有 2^(i-1) 个结点；深度为 k 的二叉树最多有 2^k - 1 个结点。
- 对任意二叉树，叶子结点数 n₀ = n₂ + 1。
- 先序、中序、后序是深度优先遍历，层序是广度优先遍历。
- 给先序和中序（或后序和中序）可以唯一确定二叉树；只给先序和后序不能唯一确定。

## 三、图

- 邻接矩阵适合稠密图，邻接表适合稀疏图。
- 深度优先搜索借助栈或递归，广度优先搜索借助队列。
- 最小生成树：Prim 算法适合稠密图，Kruskal 算法适合稀疏图。
- 单源最短路径：Dijkstra 算法不适用于带负权边的图；Floyd 算法适合求多源最短路径。

## 四、查找与排序

- 折半查找要求顺序存储且有序，时间复杂度 O(log n)。
- 快速排序平均时间 O(n log n)，最坏 O(n²)，不稳定；堆排序最坏也是 O(n log n)，不稳定。
- 归并排序时间复杂度稳定为 O(n log n)，需要 O(n) 辅助空间，稳定。
- 直接插入排序在基本有序时接近 O(n)。

## 五、答题提醒

算法题先写清思路与复杂度，再写代码；代码注意边界：空表、单结点、下标越界。`,
  },
  {
    id: 'seed-major-c2',
    title: '专业课示例 · 操作系统进程与内存管理',
    type: 'courseware',
    subject: 'major',
    description: '示例资料：进程状态、调度算法、死锁、分页与虚拟内存。',
    content_text: `# 操作系统：进程与内存管理（示例）

## 一、进程与线程

进程是资源分配的基本单位，线程是 CPU 调度的基本单位。同一进程的线程共享地址空间和打开的文件，但每个线程有独立的栈和寄存器现场。

进程的三种基本状态：就绪、运行、阻塞。就绪到运行由调度程序完成；运行到就绪是时间片用完或被抢占；运行到阻塞是等待某事件。

## 二、进程调度算法

- 先来先服务 FCFS：简单，对短作业不利，可能产生护航效应。
- 短作业优先 SJF：平均等待时间最短，但可能导致长作业饥饿。
- 时间片轮转 RR：适合分时系统，时间片过大会退化为 FCFS，过小则切换开销大。
- 优先级调度：可分为抢占式和非抢占式，需考虑优先级反转问题。

## 三、死锁

死锁产生的四个必要条件：互斥、占有并等待、不可剥夺、循环等待。处理策略包括预防、避免、检测与解除。银行家算法属于死锁避免，安全性检查寻找安全序列。

## 四、内存管理

- 分页：逻辑地址分为页号和页内偏移，物理地址由页号和帧号映射，没有外部碎片，但有内部碎片。
- 分段：按逻辑模块划分，便于共享与保护，可能产生外部碎片。
- 虚拟内存：基于局部性原理，请求分页系统在缺页时调入页面；页面置换算法有 OPT、FIFO、LRU、CLOCK。FIFO 可能出现 Belady 异常，即分配帧数增加而缺页次数反而增加。

## 五、页面置换示例

访问串 7, 0, 1, 2, 0, 3, 0, 4，物理块数为 3。使用 LRU 时，缺页次数为 6 次；使用 FIFO 时，缺页次数为 7 次。做这类题要画出每一步的物理块和置换标记。`,
  },
  {
    id: 'seed-major-e1',
    title: '专业课示例 · 数据结构综合练习',
    type: 'exercise',
    subject: 'major',
    description: '树、图、查找、排序与算法分析共 8 题。',
    content_text: `# 数据结构综合练习（示例）

## 一、选择与填空

1. 在长度为 n 的顺序表中，删除第 i 个元素需要移动多少个元素？
2. 已知一棵二叉树有 20 个叶子结点，且只有度为 2 的结点和叶子结点，则结点总数为多少？
3. n 个顶点的无向连通图至少有多少条边？n 个顶点的有向强连通图至少有多少条弧？
4. 对序列 (49, 38, 65, 97, 76, 13, 27) 做一趟快速排序（以第一个元素为枢轴），写出结果。
5. 在含有 n 个元素的有序单链表中查找某元素，时间复杂度是多少？若改用顺序表呢？

## 二、简答

6. 简述 Prim 算法与 Kruskal 算法的区别及适用场景。
7. 为什么说快速排序在最坏情况下时间复杂度为 O(n²)？如何改进？

## 三、算法设计

8. 编写算法，判断一棵二叉树是否为二叉排序树，并说明时间复杂度。

## 参考答案

1. n - i 个元素。
2. 由 n₀ = n₂ + 1，得 n₂ = 19，结点总数 n = n₀ + n₂ = 39。
3. 无向连通图至少有 n - 1 条边；有向强连通图至少有 n 条弧（构成一个环）。
4. 枢轴为 49。一趟划分后结果为 (27, 38, 13, 49, 76, 97, 65)。注意不同教材的挖坑填数过程相同，只要枢轴左侧都不大于它、右侧都不小于它即可。
5. 单链表查找为 O(n)；有序顺序表可以用折半查找，为 O(log n)。
6. Prim 算法从一个顶点出发，每次选择连接已选集合与未选集合的最小边，时间复杂度 O(n²)，适合稠密图。Kruskal 算法按边权从小到大选边，用并查集判断是否成环，时间复杂度 O(e log e)，适合稀疏图。
7. 当序列已经有序或逆序时，每次划分都极不平衡，递归深度为 n，比较次数约为 n²/2。改进方法：随机选取枢轴，或采用三数取中法；小区间改用插入排序；限制递归深度。
8. 思路：二叉排序树的中序遍历序列严格递增。进行中序遍历，记录前驱值，若当前结点值不大于前驱则返回 false。时间复杂度 O(n)，空间复杂度 O(h)，h 为树高。`,
  },
  {
    id: 'seed-major-e2',
    title: '专业课示例 · 操作系统计算题',
    type: 'exercise',
    subject: 'major',
    description: '页面置换、调度与死锁安全性检查练习。',
    content_text: `# 操作系统计算题（示例）

1. 某系统采用分页存储管理，页面大小为 1KB。逻辑地址 2500 对应的页号和页内偏移分别是多少？
2. 访问串为 1, 2, 3, 4, 1, 2, 5, 1, 2, 3, 4, 5，物理块数为 3。分别用 FIFO 和 LRU 算法计算缺页次数。
3. 有四个进程 P1、P2、P3、P4 同时到达，需要执行时间分别为 6、8、7、3。分别计算 FCFS、SJF（非抢占）、RR（时间片为 2）下的平均周转时间。
4. 系统有 5 个并发进程，都需要使用某类资源 2 个，该类资源至少有多少个才能保证不发生死锁？
5. 简述Belady异常，并说明哪种置换算法可能出现该现象。

## 参考答案

1. 2500 / 1024 = 2 余 452，所以页号为 2，页内偏移为 452。
2. FIFO：缺页 9 次；LRU：缺页 10 次。建议逐次画出物理块状态验证，命中时不改变 FIFO 队列顺序是常见易错点。
3. FCFS 完成时间依次为 6、14、21、24，周转时间 6、14、21、24，平均 16.25。SJF 顺序为 P4(3)、P1(6)、P3(7)、P2(8)，完成时间 3、9、16、24，周转时间 3、6、16、16，平均 10.25。RR(2) 需要画甘特图，平均周转时间按完成时刻减到达时刻计算。
4. 最坏情况每个进程各持有 1 个资源，共需 5 个；再增加 1 个即可让某个进程完成，所以至少 6 个。公式：n × (m - 1) + 1 = 5 × 1 + 1 = 6。
5. Belady 异常是指分配更多的物理块时，缺页次数反而增加。FIFO 页面置换算法可能出现，LRU 与 OPT 不会。`,
  },
];

export const SEED_TODOS = [
  { title: '高数：极限计算专项练习 第 1–4 题', subject: 'math' as Subject },
  { title: '英语：精拆 2 个长难句', subject: 'english' as Subject },
  { title: '政治：马原选择题 20 道', subject: 'politics' as Subject },
  { title: '专业课：复盘数据结构树与图', subject: 'major' as Subject },
];
