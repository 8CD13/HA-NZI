// Add content here. No app.js changes needed.
const THEMES=[
["Changes in contemporary Chinese society",["Family","Education and work"]],
["Chinese culture",["Traditions","Cultural activities"]],
["The development of Chinese society",["Communication and technology","Economy and environment"]],
["The impact of reform since 1978",["Reform","China–UK relationship"]]];
const QUESTIONS={
"Family":[{q:"你认为年轻人应该和父母住在一起吗？",a:["现在，很多中国年轻人面临一个选择：是和父母同住，还是独立生活？","首先，同住可以减轻经济压力，也方便互相照顾。","比如，不少双职工家庭请祖父母帮忙带孩子。","然而，住在一起也容易因为观念不同而产生矛盾。","总的来说，距离并不等于感情，关键在于互相尊重。","因此，我认为“住得近，但分开住”也许是最理想的办法。"],v:"减轻经济压力, 代沟, 双职工, 观念, 总的来说"},{q:"人口老龄化会给社会带来哪些问题？"}],
"Education and work":[{q:"高考制度公平吗？"},{q:"如果没有考试，学校应该怎样评价学生？"}],
"Traditions":[{q:"传统节日在现代社会还重要吗？"},{q:"节日商业化一定是坏事吗？"}],
"Cultural activities":[{q:"年轻人为什么应该（或不必）学习传统艺术？"},{q:"网络游戏算不算一种文化活动？"}],
"Communication and technology":[{q:"社交媒体让人们更亲近还是更疏远？"},{q:"老年人应该怎样适应无现金社会？"}],
"Economy and environment":[{q:"发展经济和保护环境能同时进行吗？"},{q:"环保主要是政府的责任还是个人的责任？"}],
"Reform":[{q:"改革开放怎样改变了普通人的生活？"},{q:"城市化对农村有什么影响？"}],
"China–UK relationship":[{q:"中英文化交流有什么好处？"},{q:"留学生能为两国关系做什么？"}]};
const VOCAB=[["代沟","dàigōu","generation gap"],["观念","guānniàn","outlook; idea"],["压力","yālì","pressure"],["矛盾","máodùn","conflict; contradiction"],["尊重","zūnzhòng","to respect"],["独立","dúlì","independent"],["然而","rán’ér","however"],["因此","yīncǐ","therefore"],["环境","huánjìng","environment"],["发展","fāzhǎn","to develop"],["鸽子","gēzi","pigeon"],["自行车","zìxíngchē","bicycle"]];
const SWAPS={"然而":["但是","不过"],"因此":["所以"],"尊重":["尊敬"],"矛盾":["冲突"],"压力":["负担"]};
const GRAMMAR=[["虽然……但是……","虽然很忙，但是他每天给父母打电话。"],["不但……而且……","网购不但方便，而且便宜。"],["只有……才……","只有大家参与，环保才能成功。"],["把 sentences","政府应该把环保放在重要位置。"],["被 passive","他的自行车被偷了。"]];
const STORIES=[{t:"最后一班车",level:"★★☆ (short sample)",x:["晚上十一点，小雨终于离开了办公室。外面下着大雨，最后一班公共汽车正要开走。她一边跑一边喊，车却没有停。","这时，一位骑电动车的老人停在她身边。“去哪儿？我送你。”小雨有点儿犹豫，因为她不认识他。老人笑了笑，拿出一张旧照片：“我女儿以前也常常加班。她现在在国外，三年没回家了。”","到家以后，小雨想给他钱，他却摇摇头：“给你妈妈打个电话吧。”那天夜里，小雨和母亲聊了很久。"],qs:[["Why could Xiaoyu not get the bus?","It was leaving and did not stop."],["What did the old man show her?","An old photo, while talking about his daughter."],["What did he ask for instead of money?","That she phone her mother."]]}];
const PAGES={
pigeon:["《一只叫凤的鸽子》 曹文轩",["Essay questions: 鸽子“凤”有什么象征意义？ · 作品怎样表现人和动物的感情？ · 主人公经历了怎样的成长？","Plan: 观点 → 情节证据 → 手法（象征、对比、细节描写） → 另一种理解 → 评价 → 结论","Add plot, characters and quotations from your class copy in the notes below."]],
bicycle:["《十七岁的单车》 王小帅",["Characters: 郭连贵 (a rural migrant working as a courier), 小坚 (a student who buys the stolen bike second-hand), 潇潇 (the girl Jian likes).","Plot: Gui’s work bike is stolen; Jian has it; after conflict they share it on alternate days; violence follows and Gui carries the wrecked bike away.","Essay: 自行车对两个主人公分别意味着什么？ Gui: livelihood and belonging. Jian: status and self-respect. Then weigh class, city v. countryside and masculinity.","Techniques to track: long shots of Beijing’s traffic and hutongs, sparse dialogue, the bike as a symbol."]],
irp:["Independent Research Project",["Structure: 研究问题 → 第一个来源的观点 → 第二个来源的观点 → 比较与评价 → 我的结论","Source checks: 作者是谁？什么时候发表？有什么证据？有没有偏见？","Follow-ups: 你为什么选这个题目？哪个来源更可靠？你的看法改变了吗？","Useful: 我想讨论的题目是…… / 两位作者的观点不一样。"]]};
