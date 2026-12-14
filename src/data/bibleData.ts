export type BibleVersionId = 'NKJV' | 'ICB' | 'NIrV';

export interface BibleVersionMeta {
  id: BibleVersionId;
  shortName: string;
  fullName: string;
  readingLevel: string;
  description: string;
}

export const BIBLE_VERSIONS: BibleVersionMeta[] = [
  {
    id: 'NKJV',
    shortName: 'NKJV',
    fullName: 'New King James Version',
    readingLevel: 'Standard Study & Devotion',
    description: 'Classic faithful translation preserving reverent phrasing in clear modern English.',
  },
  {
    id: 'ICB',
    shortName: 'ICB',
    fullName: "International Children's Bible",
    readingLevel: 'Child-Friendly (Grades 1–7)',
    description: 'Specifically translated for young readers with short sentences and simple everyday vocabulary.',
  },
  {
    id: 'NIrV',
    shortName: 'NIrV',
    fullName: "New International Reader's Version",
    readingLevel: 'Early Reader Friendly (Beginner / Primary)',
    description: 'Stepping-stone edition using shorter sentences and clearer words designed for emerging readers.',
  },
];

export interface BibleVerseEntry {
  verse: number;
  NKJV: string;
  ICB: string;
  NIrV: string;
}

export interface BiblePassage {
  id: string;
  book: string;
  chapterLabel: string;
  title: string;
  testament: 'Old Testament' | 'New Testament';
  theme: string;
  summary: string;
  memoryVerseNumber: number;
  verses: BibleVerseEntry[];
}

export const BIBLE_PASSAGES: BiblePassage[] = [
  {
    id: 'gen-1',
    book: 'Genesis',
    chapterLabel: 'Genesis 1:1–5, 26–31',
    title: 'God Creates the World & Humanity',
    testament: 'Old Testament',
    theme: 'Creation & Stewardship',
    summary: 'How God spoke light, sky, land, and living creatures into being and entrusted creation to humanity.',
    memoryVerseNumber: 1,
    verses: [
      {
        verse: 1,
        NKJV: 'In the beginning God created the heavens and the earth.',
        ICB: 'In the beginning God created the sky and the earth.',
        NIrV: 'In the beginning, God created the heavens and the earth.',
      },
      {
        verse: 2,
        NKJV: 'The earth was without form, and void; and darkness was on the face of the deep. And the Spirit of God was hovering over the face of the waters.',
        ICB: 'The earth was empty and had no form. Darkness covered the ocean, and God’s Spirit was moving over the water.',
        NIrV: 'The earth didn’t have any shape. And it was empty. There was darkness over the surface of the waves. At that time, the Spirit of God was hovering over the waters.',
      },
      {
        verse: 3,
        NKJV: 'Then God said, "Let there be light"; and there was light.',
        ICB: 'Then God said, "Let there be light." And there was light.',
        NIrV: 'God said, "Let there be light." And there was light.',
      },
      {
        verse: 4,
        NKJV: 'And God saw the light, that it was good; and God divided the light from the darkness.',
        ICB: 'God saw that the light was good. Then he divided the light from the darkness.',
        NIrV: 'God saw that the light was good. He separated the light from the darkness.',
      },
      {
        verse: 5,
        NKJV: 'God called the light Day, and the darkness He called Night. So the evening and the morning were the first day.',
        ICB: 'God named the light "day," and he named the darkness "night." Evening passed, and morning came. This was the first day.',
        NIrV: 'God called the light "day." He called the darkness "night." There was evening, and there was morning. It was day one.',
      },
      {
        verse: 27,
        NKJV: 'So God created man in His own image; in the image of God He created him; male and female He created them.',
        ICB: 'So God created human beings in his image. In the image of God he created them. He created them male and female.',
        NIrV: 'So God created human beings in his own likeness. He created them to be like himself. He created them as male and female.',
      },
      {
        verse: 31,
        NKJV: 'Then God saw everything that He had made, and indeed it was very good. So the evening and the morning were the sixth day.',
        ICB: 'God looked at everything he had made, and it was very good. Evening passed, and morning came. This was the sixth day.',
        NIrV: 'God saw everything he had made. And it was very good. There was evening, and there was morning. It was day six.',
      },
    ],
  },
  {
    id: 'psalm-23',
    book: 'Psalms',
    chapterLabel: 'Psalm 23:1–6',
    title: 'The Lord Is My Shepherd',
    testament: 'Old Testament',
    theme: 'Trust & God’s Care',
    summary: 'King David’s song celebrating God’s gentle guidance, peace, and protection in every season.',
    memoryVerseNumber: 1,
    verses: [
      {
        verse: 1,
        NKJV: 'The LORD is my shepherd; I shall not want.',
        ICB: 'The Lord is my shepherd. I have everything I need.',
        NIrV: 'The Lord is my shepherd. He gives me everything I need.',
      },
      {
        verse: 2,
        NKJV: 'He makes me to lie down in green pastures; He leads me beside the still waters.',
        ICB: 'He gives me rest in green pastures. He leads me to calm water.',
        NIrV: 'He lets me lie down in fields of green grass. He leads me beside quiet waters.',
      },
      {
        verse: 3,
        NKJV: 'He restores my soul; He leads me in the paths of righteousness for His name’s sake.',
        ICB: 'He gives me new strength. For the good of his name, he leads me on paths that are right.',
        NIrV: 'He gives me new strength. He guides me in the right paths for the honor of his name.',
      },
      {
        verse: 4,
        NKJV: 'Yea, though I walk through the valley of the shadow of death, I will fear no evil; for You are with me; Your rod and Your staff, they comfort me.',
        ICB: 'Even if I walk through a very dark valley, I will not be afraid, because you are with me. Your rod and your walking stick comfort me.',
        NIrV: 'Even though I walk through the darkest valley, I will not be afraid. You are with me. Your shepherd’s rod and staff comfort me.',
      },
      {
        verse: 5,
        NKJV: 'You prepare a table before me in the presence of my enemies; You anoint my head with oil; my cup runs over.',
        ICB: 'You prepare a meal for me in front of my enemies. You pour oil on my head. You fill my cup to overflowing.',
        NIrV: 'You prepare a feast for me right in front of my enemies. You pour oil on my head. My cup overflows.',
      },
      {
        verse: 6,
        NKJV: 'Surely goodness and mercy shall follow me all the days of my life; and I will dwell in the house of the LORD forever.',
        ICB: 'Surely your goodness and love will be with me all my life. And I will live in the house of the Lord forever.',
        NIrV: 'I am sure that your goodness and love will follow me all the days of my life. And I will live in the house of the Lord forever.',
      },
    ],
  },
  {
    id: 'psalm-100',
    book: 'Psalms',
    chapterLabel: 'Psalm 100:1–5',
    title: 'A Song of Thankfulness & Joy',
    testament: 'Old Testament',
    theme: 'Gratitude & Worship',
    summary: 'An invitation for all nations and learners to enter each day with gladness and gratitude.',
    memoryVerseNumber: 5,
    verses: [
      {
        verse: 1,
        NKJV: 'Make a joyful shout to the LORD, all you lands!',
        ICB: 'Shout to the Lord, all the earth.',
        NIrV: 'Shout for joy to the Lord, everyone on earth.',
      },
      {
        verse: 2,
        NKJV: 'Serve the LORD with gladness; come before His presence with singing.',
        ICB: 'Serve the Lord with joy. Come before him with singing.',
        NIrV: 'Worship the Lord with gladness. Come to him with songs of joy.',
      },
      {
        verse: 3,
        NKJV: 'Know that the LORD, He is God; it is He who has made us, and not we ourselves; we are His people and the sheep of His pasture.',
        ICB: 'Know that the Lord is God. He made us, and we belong to him. We are his people, the sheep he tends.',
        NIrV: 'Know that the Lord is God. He made us, and we belong to him. We are his people. We are the sheep belonging to his flock.',
      },
      {
        verse: 4,
        NKJV: 'Enter into His gates with thanksgiving, and into His courts with praise. Be thankful to Him, and bless His name.',
        ICB: 'Enter his gates with songs of thanks. Come into his courtyards with praise. Give thanks to him and praise his name.',
        NIrV: 'Give thanks as you enter the gates of his temple. Give praise as you enter its courtyards. Give thanks to him and praise his name.',
      },
      {
        verse: 5,
        NKJV: 'For the LORD is good; His mercy is everlasting, and His truth endures to all generations.',
        ICB: 'The Lord is good. His love lasts forever, and his loyalty continues through all generations.',
        NIrV: 'The Lord is good. His faithful love continues forever. He will be faithful to all people for all time to come.',
      },
    ],
  },
  {
    id: 'proverbs-3',
    book: 'Proverbs',
    chapterLabel: 'Proverbs 3:1–7',
    title: 'Wisdom, Diligence & Trust',
    testament: 'Old Testament',
    theme: 'Wisdom & School Diligence',
    summary: 'Guidance for learners on keeping wisdom, kindness, honesty, and trusting God in decisions.',
    memoryVerseNumber: 5,
    verses: [
      {
        verse: 1,
        NKJV: 'My son, do not forget my law, but let your heart keep my commands;',
        ICB: 'My child, do not forget my teaching. Keep my commands in mind.',
        NIrV: 'My son, do not forget my teaching. Keep my commands in your heart.',
      },
      {
        verse: 2,
        NKJV: 'For length of days and long life and peace they will add to you.',
        ICB: 'They will give you many years of life and bring you success.',
        NIrV: 'They will help you live for many years. They will bring you peace and success.',
      },
      {
        verse: 3,
        NKJV: 'Let not mercy and truth forsake you; bind them around your neck, write them on the tablet of your heart,',
        ICB: 'Never let love and truth leave you. Tie them around your neck. Write them on the tablet of your heart.',
        NIrV: 'Never let love and truth leave you. Tie them around your neck. Write them on the tablet of your heart.',
      },
      {
        verse: 4,
        NKJV: 'And so find favor and high esteem in the sight of God and man.',
        ICB: 'Then you will please God and gain the respect of people.',
        NIrV: 'Then you will find favor with God and people. You will have a good name with them.',
      },
      {
        verse: 5,
        NKJV: 'Trust in the LORD with all your heart, and lean not on your own understanding;',
        ICB: 'Trust the Lord with all your heart. Don’t depend on your own understanding.',
        NIrV: 'Trust in the Lord with all your heart. Do not depend on your own understanding.',
      },
      {
        verse: 6,
        NKJV: 'In all your ways acknowledge Him, and He shall direct your paths.',
        ICB: 'Remember the Lord in everything you do. And he will give you success.',
        NIrV: 'In all your ways obey him. Then he will make your paths smooth and straight.',
      },
    ],
  },
  {
    id: 'matthew-5',
    book: 'Matthew',
    chapterLabel: 'Matthew 5:3–16',
    title: 'The Beatitudes & Being Light',
    testament: 'New Testament',
    theme: 'Character & Peacemaking',
    summary: 'Jesus teaches how kindness, humility, fairness, and peacemaking shine like a light at school and home.',
    memoryVerseNumber: 16,
    verses: [
      {
        verse: 3,
        NKJV: 'Blessed are the poor in spirit, for theirs is the kingdom of heaven.',
        ICB: 'People who know they have spiritual needs are blessed. The kingdom of heaven belongs to them.',
        NIrV: 'Blessed are those who are spiritually needy. The kingdom of heaven belongs to them.',
      },
      {
        verse: 6,
        NKJV: 'Blessed are those who hunger and thirst for righteousness, for they shall be filled.',
        ICB: 'People who want to do right more than anything else are blessed. God will fully satisfy them.',
        NIrV: 'Blessed are those who are hungry and thirsty for what is right. They will be filled.',
      },
      {
        verse: 7,
        NKJV: 'Blessed are the merciful, for they shall obtain mercy.',
        ICB: 'People who show mercy to others are blessed. Mercy will be given to them.',
        NIrV: 'Blessed are those who show mercy. They will be shown mercy.',
      },
      {
        verse: 9,
        NKJV: 'Blessed are the peacemakers, for they shall be called sons of God.',
        ICB: 'People who work for peace are blessed. God will call them his children.',
        NIrV: 'Blessed are those who make peace. They will be called children of God.',
      },
      {
        verse: 14,
        NKJV: 'You are the light of the world. A city that is set on a hill cannot be hidden.',
        ICB: 'You are the light that gives light to the world. A city that is built on a hill cannot be hidden.',
        NIrV: 'You are the light of the world. A town built on a hill can’t be hidden.',
      },
      {
        verse: 16,
        NKJV: 'Let your light so shine before men, that they may see your good works and glorify your Father in heaven.',
        ICB: 'In the same way, you should be a light for other people. Live so that they will see the good things you do and will praise your Father in heaven.',
        NIrV: 'In the same way, let your light shine so others can see it. Then they will see the good things you do. And they will bring glory to your Father who is in heaven.',
      },
    ],
  },
  {
    id: 'luke-10',
    book: 'Luke',
    chapterLabel: 'Luke 10:27–37',
    title: 'The Good Samaritan',
    testament: 'New Testament',
    theme: 'Compassion & Helping Others',
    summary: 'Jesus illustrates loving your neighbor through a traveler who stops to help someone in need.',
    memoryVerseNumber: 27,
    verses: [
      {
        verse: 27,
        NKJV: 'So he answered and said, "You shall love the LORD your God with all your heart, with all your soul, with all your strength, and with all your mind," and "your neighbor as yourself."',
        ICB: 'The man answered, "Love the Lord your God. Love him with all your heart, all your soul, all your strength, and all your mind." Also, "You must love your neighbor as you love yourself."',
        NIrV: 'He answered, "\'Love the Lord your God with all your heart and with all your soul. Love him with all your strength and with all your mind.\' And, \'Love your neighbor as you love yourself.\'"',
      },
      {
        verse: 33,
        NKJV: 'But a certain Samaritan, as he journeyed, came where he was. And when he saw him, he had compassion.',
        ICB: 'Then a Samaritan man traveling down that road came to where the hurt man was. He saw the man and felt very sorry for him.',
        NIrV: 'But a Samaritan, as he traveled, came where the man was. When he saw him, he took pity on him.',
      },
      {
        verse: 34,
        NKJV: 'So he went to him and bandaged his wounds, pouring on oil and wine; and he set him on his own animal, brought him to an inn, and took care of him.',
        ICB: 'The Samaritan went to him and poured olive oil and wine on his wounds and bandaged them. He put the hurt man on his own donkey and took him to an inn. At the inn, the Samaritan took care of him.',
        NIrV: 'He went to him and bandaged his wounds, pouring on oil and wine. Then he put the man on his own donkey. He brought him to an inn and took care of him.',
      },
      {
        verse: 37,
        NKJV: 'And he said, "He who showed mercy on him." Then Jesus said to him, "Go and do likewise."',
        ICB: 'The expert in the law answered, "The one who helped him." Jesus said to him, "Then go and do the same thing he did."',
        NIrV: 'The authority on the law replied, "The one who showed mercy to him." Jesus told him, "Go and do the same."',
      },
    ],
  },
  {
    id: 'john-3',
    book: 'John',
    chapterLabel: 'John 3:16–17',
    title: 'God’s Love for the World',
    testament: 'New Testament',
    theme: 'Love & Hope',
    summary: 'The central message of God’s generous love toward all people everywhere.',
    memoryVerseNumber: 16,
    verses: [
      {
        verse: 16,
        NKJV: 'For God so loved the world that He gave His only begotten Son, that whoever believes in Him should not perish but have everlasting life.',
        ICB: 'God loved the world so much that he gave his one and only Son so that whoever believes in him may not be lost, but have eternal life.',
        NIrV: 'God so loved the world that he gave his one and only Son. Anyone who believes in him will not die but will have eternal life.',
      },
      {
        verse: 17,
        NKJV: 'For God did not send His Son into the world to condemn the world, but that the world through Him might be saved.',
        ICB: 'God did not send his Son into the world to judge the world guilty, but to save the world through him.',
        NIrV: 'God did not send his Son into the world to judge the world. He sent his Son to save the world through him.',
      },
    ],
  },
  {
    id: '1cor-13',
    book: '1 Corinthians',
    chapterLabel: '1 Corinthians 13:4–8, 13',
    title: 'The Way of Love',
    testament: 'New Testament',
    theme: 'Kindness, Patience & Unity',
    summary: 'How patience, kindness, honesty, and respect build strong friendships and classrooms.',
    memoryVerseNumber: 4,
    verses: [
      {
        verse: 4,
        NKJV: 'Love suffers long and is kind; love does not envy; love does not parade itself, is not puffed up;',
        ICB: 'Love is patient and kind. Love is not jealous, it does not brag, and it is not proud.',
        NIrV: 'Love is patient. Love is kind. It does not want what belongs to others. It does not brag. It is not proud.',
      },
      {
        verse: 5,
        NKJV: 'does not behave rudely, does not seek its own, is not provoked, thinks no evil;',
        ICB: 'Love is not rude, is not selfish, and does not become angry easily. Love does not remember wrongs done against it.',
        NIrV: 'It does not dishonor other people. It does not look out for its own interests. It does not easily become angry. It does not keep track of other people’s wrongs.',
      },
      {
        verse: 6,
        NKJV: 'does not rejoice in iniquity, but rejoices in the truth;',
        ICB: 'Love takes no pleasure in evil, but rejoices over the truth.',
        NIrV: 'Love is not happy with evil. But it is full of joy when the truth is spoken.',
      },
      {
        verse: 7,
        NKJV: 'bears all things, believes all things, hopes all things, endures all things.',
        ICB: 'Love patiently accepts all things. It always trusts, always hopes, and always continues strong.',
        NIrV: 'It always protects. It always trusts. It always hopes. It never gives up.',
      },
      {
        verse: 13,
        NKJV: 'And now abide faith, hope, love, these three; but the greatest of these is love.',
        ICB: 'So these three things continue forever: faith, hope, and love. And the greatest of these is love.',
        NIrV: 'Three things will last forever. They are faith, hope, and love. But the greatest of these is love.',
      },
    ],
  },
  {
    id: 'galatians-5',
    book: 'Galatians',
    chapterLabel: 'Galatians 5:22–25',
    title: 'The Fruit of the Spirit',
    testament: 'New Testament',
    theme: 'Virtues & Self-Control',
    summary: 'Nine character qualities that grow in a caring community: love, joy, peace, patience, kindness, goodness, faithfulness, gentleness, and self-control.',
    memoryVerseNumber: 22,
    verses: [
      {
        verse: 22,
        NKJV: 'But the fruit of the Spirit is love, joy, peace, longsuffering, kindness, goodness, faithfulness,',
        ICB: 'But the Spirit gives love, joy, peace, patience, kindness, goodness, faithfulness,',
        NIrV: 'But the fruit the Holy Spirit produces is love, joy and peace. It is being patient, kind and good. It is being faithful',
      },
      {
        verse: 23,
        NKJV: 'gentleness, self-control. Against such there is no law.',
        ICB: 'gentleness, and self-control. There is no law that says these things are wrong.',
        NIrV: 'and gentle and having control of oneself. There is no law against things of that kind.',
      },
      {
        verse: 25,
        NKJV: 'If we live in the Spirit, let us also walk in the Spirit.',
        ICB: 'We get our new life from the Spirit. So we should follow the Spirit.',
        NIrV: 'Since we live by the Spirit, let us keep in step with the Spirit.',
      },
    ],
  },
  {
    id: 'philippians-4',
    book: 'Philippians',
    chapterLabel: 'Philippians 4:4–9, 13',
    title: 'Peace, Courage & Right Thinking',
    testament: 'New Testament',
    theme: 'Peace & Perseverance',
    summary: 'Encouragement for students facing exams or challenges to pray calmly and focus on what is true and admirable.',
    memoryVerseNumber: 13,
    verses: [
      {
        verse: 4,
        NKJV: 'Rejoice in the Lord always. Again I will say, rejoice!',
        ICB: 'Always be full of joy in the Lord. I say it again, rejoice!',
        NIrV: 'Always be joyful because you belong to the Lord. I will say it again. Be joyful!',
      },
      {
        verse: 6,
        NKJV: 'Be anxious for nothing, but in everything by prayer and supplication, with thanksgiving, let your requests be made known to God;',
        ICB: 'Do not worry about anything. But pray and ask God for everything you need. And when you pray, always give thanks.',
        NIrV: 'Don’t worry about anything. No matter what happens, tell God about everything. Ask and pray, and give thanks to him.',
      },
      {
        verse: 7,
        NKJV: 'and the peace of God, which surpasses all understanding, will guard your hearts and minds through Christ Jesus.',
        ICB: 'And God’s peace will keep your hearts and minds safe in Christ Jesus. The peace that God gives is so great that we cannot understand it.',
        NIrV: 'Then God’s peace will watch over your hearts and your minds. He will do this because you belong to Christ Jesus. God’s peace can never be completely understood.',
      },
      {
        verse: 8,
        NKJV: 'Finally, brethren, whatever things are true, whatever things are noble, whatever things are just, whatever things are pure, whatever things are lovely, whatever things are of good report, if there is any virtue and if there is anything praiseworthy—meditate on these things.',
        ICB: 'Brothers and sisters, think about the things that are good and worthy of praise. Think about the things that are true and honorable and right and pure and beautiful and respected.',
        NIrV: 'Finally, my brothers and sisters, always think about what is true. Think about what is noble, right and pure. Think about what is lovely and worthy of respect. If anything is excellent or worthy of praise, think about those kinds of things.',
      },
      {
        verse: 13,
        NKJV: 'I can do all things through Christ who strengthens me.',
        ICB: 'I can do all things through Christ because he gives me strength.',
        NIrV: 'I can do all this by the power of Christ. He gives me strength.',
      },
    ],
  },
];
