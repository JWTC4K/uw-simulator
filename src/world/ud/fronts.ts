/** Shop fronts of the University District as they stood in 2025 and 2026, building by building. Names and order come from OpenStreetMap (2026), colours, signs and awnings
 *  from street photographs seen by eye; docs/udistrict/RESEARCH.md says which are certain.
 *
 *  "> id side" starts one side of a building (the survey's building number). Shops follow north to south, or west to east, one per line:
 *  name ; share of the width ; wall ; fascia board ; colour of the letters ; font ; options
 *  Wall: a letter for the material (b brick, o old brick, s stucco, k stone, c concrete, w lap siding, l boards, m smooth metal, r ribbed metal, p panel, x painted plaster, t shingle) and its colour.
 *  Fascia "-": letters straight on the wall. Colour of letters "-": no sign.
 *  Options: t=other words on the sign, u=second line, aw# cloth awning (aw#a/#b stripes), sl# solid canopy, gl glass canopy, bl=TEXT/#board/#letters a sign on a bracket, k what is inside (0 clothes, 1 shelves,
 *  2 tables, 4 office, 6 counter, 7 papered over), in# colour of the room, fr# frames, tr# piers, dr# doors, lay=openings, sg=height of the letters, g lamps over the sign, ne neon, no plain wall with a window, job a front that src/game/front builds. */
export const FRONTS = `
# ---------------- The Ave, east side, north to south
> 54544 W
Birrieria Pepe El Toro;1;x#f0e7d2;#b3261e;#f6e3a1;e;aw#1f6d3a,k2
> 3189 W
The Man Who Sold The World;1;b#7a4a3a;#23262a;#e8c15a;l;aw#2b3a4a,k3
> 4104 W
CM Chicken;1.1;b#7d4a3b;#1d1f22;#f0b62e;O;aw#a3262a,k2
Snowy Village;1;b#7d4a3b;#eef3f5;#3c78a8;O;aw#a3262a,k2,u=BINGSOO AND TAIYAKI
apartment lobby;.7;b#7d4a3b;-;#e8e3d6;w;t=5264,k4,lay=b.5W1.4b.2d1.9b.2W1.4b.5,gl
> 3106 W
State Farm;1;b#6d4238;#c4262c;#ffffff;O;k4
> 3897 W
A-Pizza Mart;1.2;b#3b3533;#1f2a22;#e24a32;e;k2,sl#4a4038,bl=PIZZA/#c22d25/#ffffff
Tig Kitchen and Bar;1;b#3b3533;#24201e;#d9a441;g;k2,sl#4a4038
Muriel's Landing;.8;b#3b3533;-;#d9cbb0;w;k4,lay=b.6W1.7b.2d2b.2W1.7b.6,gl
Cold Plate Dessert;.8;b#3b3533;#e9f1f2;#2f7f93;O;k6,sl#4a4038
Araya's Place;1.1;b#3b3533;#3f6b2e;#f4f0df;g;k2,sl#4a4038,u=VEGAN THAI CUISINE
> 3216 W
StudioLife;1.3;o#6b4336;#1c1d20;#e9e4d6;w;k1,u=THEATRE COMPANY
Cenotaph Records;1;o#6b4336;#2a1f2b;#d8cfe0;g;k1,p
> 3107 W
Black Dolphin;1;b#7a4c3a;#16181b;#cfd6d8;g;aw#a3262a,k4,u=TATTOO
The Spot Smoke Shop;1;b#7a4c3a;#1d4f34;#f1c84a;O;aw#a3262a,k1,ne
Nathan's Barbershop;.8;b#7a4c3a;#20345c;#ffffff;l;aw#a3262a,k4
The Globe Bookstore;1.1;b#7a4c3a;#2b3a4e;#e9d9a4;l;aw#a3262a,k1
Sunny Island Nails & Spa;1;b#7a4c3a;#f3d9de;#a8396b;O;aw#a3262a,k4
> 3111 W
Continent Books;1;w#8b9095;#e7dfc9;#33302c;l;k1
Jasmine Spa;.8;w#8b9095;#3b5c45;#f0ead8;L;k4,fr#e6e4dc
> 3103 W
Tracy's Hair Studio;1;w#8d9196;#ece9e0;#8c2f55;L;k4,fr#e6e4dc
GoEBITS;1;w#8d9196;#1d4f91;#ffffff;O;k1,fr#e6e4dc,u=COMPUTER REPAIR
> 3112 W
Ku Sushi & Izakaya;1.4;b#6f7275;#17181b;#e8483a;g;k2,sl#2c4a63
vacant;.9;b#6f7275;-;-;w;k7,sl#2c4a63
apartment lobby;.8;b#6f7275;-;#eef0ee;w;t=5200,k4,lay=b.6W1.7b.2d2b.2W1.7b.6,sl#2c4a63
corner shop;1;b#6f7275;-;-;w;k7,sl#2c4a63
> 3864 W
Sumo Sushi & Grill;1.5;b#77797a;#1c1c1e;#e6392e;e;k2,sl#33373a,u=ALL YOU CAN EAT
fitness room;1;b#77797a;-;-;w;k4,sl#33373a
apartment lobby;1;b#77797a;-;#f0f0ec;w;t=5000 UNIVERSITY WAY,k4,lay=b.6W3b.2d2.2b.2W3b.6,sl#33373a
Morsel;1.1;b#77797a;#2a2624;#efe3c8;L;k6,sl#33373a,u=BISCUITS
Yi Fang Tea;.9;b#77797a;#efe6d2;#3a2a1e;g;k6,sl#33373a
Cathay Bank;1.2;b#77797a;#8c1d24;#f4d58a;l;k4,sl#33373a
> 3864 S
Cathay Bank;1;b#77797a;#8c1d24;#f4d58a;l;k4,sl#33373a
offices;1;b#77797a;-;-;w;k4,sl#33373a
> 2722 W
ROMA;1;x#ece8dc;#1f3d2c;#f0e7cf;g;k2,aw#7d1f22,u=PIZZA AND PASTA
> 2722 N
ROMA;1;x#ece8dc;#1f3d2c;#f0e7cf;g;k2,aw#7d1f22
vacant;1;x#ece8dc;-;-;w;k7
> 2721 W
Scorpio Cafe;1;k#c9bfa8;#1f1c1d;#d93a35;e;k2,aw#7a1c20
Mr Lu's Burgers & Seafood;1;k#c9bfa8;#b3202a;#ffffff;O;k2,aw#7a1c20
> 2718 W
Valley of Roses;.6;k#d2c7b2;#f0dde0;#b0316b;L;k0,aw#a9262d
space;1;b#6b3d30;-;-;w;job
> 4180 W
Novabox Karaoke;1;s#b3672c;#15131c;#ff6fae;O;k2,fr#5d6b3a,ne,bl=NOVABOX/#15131c/#ff6fae
> 2715 W
Lucky Vintage;1.3;b#8b4636;#2f5b45;#f3c53a;e;k0,fr#2f5b45,bl=VINTAGE|CLOTHING/#f3c53a/#23392c
Rudy's Barbershop;1;b#8b4636;#e9e4d8;#a8262a;O;k4,fr#2f5b45
> 2727 W
Cheba Hut;1.1;k#d6c9b0;#2f7a3b;#f2d24b;e;k2,u=TOASTED SUBS,sl#2a2d2f
apartment lobby;.7;k#d6c9b0;-;#3a332c;g;t=LOTHLORIEN,k4,lay=b.5W1.5b.2d2b.2W1.5b.5,sl#2a2d2f
Mail Etc;1;k#d6c9b0;#2257a0;#ffffff;O;k4,sl#2a2d2f
YGF Malatang;1;k#d6c9b0;#b3161d;#f8d65a;O;k2,sl#2a2d2f
uBreakiFix;1;k#d6c9b0;#1b75bb;#ffffff;O;k4,sl#2a2d2f
Sharetea;.9;k#d6c9b0;#d9272e;#ffffff;O;k6,sl#2a2d2f
> 2729 W
University Manor;1.6;k#d9cfba;-;#4a3b32;g;t=UNIVERSITY MANOR,k4,lay=b1w2b1w2b1D2b1w2b1w2b1,dr#5a3a2a
7-Eleven;1;k#d9cfba;#f4f1ea;#1b7a43;O;k1,lay=b.5W3.4b.3d2b.3W3.4b.5
> 46 W
Red Light;1.4;k#e4d9bf;#17181a;#d9262c;B;k0,u=VINTAGE CLOTHING,bl=RED|LIGHT/#c8202a/#ffffff,ne
The Yoga Shala;.6;k#e4d9bf;-;#3b3a38;w;k4,lay=b.5D1.3b.5
Late Night Vintage Market;1.2;k#e4d9bf;#3a1f4c;#f0c63d;B;k0,aw#1f2123
> 47 W
Gargoyles Statuary;1;k#e6dcc3;#2a2522;#e3dcc6;l;k1,bl=GARGOYLES/#2a2522/#d8c48c,aw#1f2123
Inner Visions;1;k#e6dcc3;#203f86;#f2cf47;L;k1
vacant;.8;k#e6dcc3;-;-;w;k7
HiFi LoFi;1;b#b08a62;#f2efe6;#c43b2f;e;k1,u=RECORDS
> 137 W
Lucky Dog;1;k#efece2;#2c6b57;#f3cb48;e;k0
Cloudz Vape and Glass;.9;k#efece2;#22262b;#57d0c0;O;k1,ne
Xi'an Noodles;1;x#2f4a3a;#b01c20;#f8e2a0;g;k2
> 136 W
street door;.36;b#8a4a3a;-;-;w;k4,lay=b.3D1.3b.3
goose;1;b#5b4a40;-;-;w;job
> 138 W
Ancient Gate Coffee;1.2;x#24211f;#24211f;#d9a94e;g;k6
vacant;1;x#5c3f77;-;-;w;k7
> 133 W
Korean Tofu House Express;1;b#c1a47d;#17181a;#ffffff;O;k2
mascot;1;b#a8a399;-;-;w;job
> 134 W
Oasis;1.1;b#c1a47d;#101114;#3f8fe0;L;k2,ne
KUOW;.9;c#9a9a94;#e8e6df;#23262a;O;k4,u=94.9 PUBLIC RADIO
> 130 W
Just Burgers;1;c#b9b5ab;#d4371c;#f9dc55;e;k2
line;1;c#6f6a62;-;-;w;job
> 131 W
Panda Noodle Bar;.8;k#f0efe9;#2d6ca8;#ffffff;O;k2,aw#24568a
bouldering windows;1.2;k#f0efe9;-;-;w;k4,lay=i.6W3i.6W3i.6
> 122 W
Golden Smoke House;1;s#e9e6de;#17181a;#e9b93c;g;k1,aw#2a3238,ne
> 122 N
Solo Noodle;1;s#e9e6de;#b4211f;#ffffff;O;k2
hotel door;.7;s#e9e6de;-;-;w;k4,lay=b.5D1.5b.5
vacant;1;s#e9e6de;-;-;w;k7
> 124 W
vacant;1;b#8d6a52;-;-;w;k7
> 128 W
Shanti Threading Salon;1;b#96694c;#6a2c70;#f4e6f5;L;k4
Shahi Indian Kitchen;1;b#96694c;#c8551c;#fff2d8;e;k2
> 126 W
EZ Copy & Print;1;s#efeee9;#1d5fae;#ffffff;O;k4
Studio Ma;.8;s#efeee9;-;#2b2d30;w;k4
> 121 W
Shiga's Imports;1;x#7e1f22;#1b1a1b;#e5c987;g;k1,aw#22201f,u=JAPANESE GIFTS
> 116 W
Crossroads Trading;1;b#8d5b48;#2c2f33;#ffffff;O;k0,fr#6f7577,bl=CROSSROADS/#ffffff/#23262a
> 116 S
Crossroads Trading;1;b#8d5b48;#2c2f33;#ffffff;O;k0,fr#6f7577
staff door;.7;b#8d5b48;-;-;w;no
> 3873 W
burger;1;b#463a34;-;-;w;job
street door;1;b#8a5442;-;-;w;k7
> 2201 W
Chili's Deli & Mart;1;s#5e9a55;#f3d23c;#b3261e;e;k1,aw#1f6d3a
> 3928 W
Sultan Gyro Grill;1;s#c98a4b;#b3221f;#ffffff;e;k2
Chili's South Indian;1;s#3d2347;#f1b52d;#a4231f;e;k2
> 3916 W
H Mart;1;x#e9e7e0;-;-;w;k1,aw#2b63b5,lay=i.4W2.4i.2d1.9i.2W2.4i.4
> 2207 W
Jai Thai;.8;s#7f8f9a;#245b86;#ffffff;L;k2,tr#4e5a66
pizza;1;x#5d6468;-;-;w;job
Bombay;.8;s#7f8f9a;#f1eee6;#c4261d;O;k2,u=INDIAN EXPRESS
> 2205 W
Bulldog News & Cafe;1.3;o#6a4034;-;-;l;k1,aw#17181a,lay=i.35w2.2i.25w2.2i.25r1.5i.25w2.2i.35,bl=BULLDOG|NEWS/#17181a/#f0e8d8
Professional Copy & Print;1;o#6a4034;#1c2f55;#ffffff;O;k4,tr#1c2f55
> 2205 S
Professional Copy & Print;.8;o#6a4034;#1c2f55;#ffffff;O;k4,tr#1c2f55
street door;.4;o#6a4034;-;-;w;k4,lay=b.4D1.3b.4
Magus Books;1.4;x#1f5c50;#1f5c50;#f0dfae;l;k1,aw#1f5c50
> 3885 W
Burger and Kabob Hut;1;s#efece4;#d22f27;#ffffff;e;k2,aw#d22f27/#f2efe6
> 3879 W
Samurai Noodle;1;l#9a2f28;#1a1a1c;#f1ead8;g;k2,bl=SAMURAI|NOODLE/#1a1a1c/#e23a30
> 3881 W
U:Dupbop;1;m#2c2f31;#f1c232;#1f2123;e;k6
> 3884 W
Cafe Solstice;1;x#202224;-;#c9925a;g;t=SOLSTICE,k2,fr#6b4a34,lay=b.3W2.6b.2d1.9b.2W3.6b.3
> 3883 W
Shultzy's;1.2;b#e3c03c;-;#a3201f;e;k2,dr#a3201f,fr#5c2a20,bl=SHULTZY'S/#a3201f/#f7dc74
Bar & Grill;1;b#e3c03c;-;#23211c;B;t=BAR AND GRILL,k2,fr#5c2a20
> 2198 W
vacant;1;b#8a563f;-;-;w;k7,aw#9a6a3c
> 108 W
Wells Fargo;1;s#cfab81;#b3202a;#f7c948;l;t=WELLS FARGO,k4,lay=b1w2.4b.8w2.4b.8d2b1
> 108 S
Wells Fargo;1;s#cfab81;#b3202a;#f7c948;l;t=WELLS FARGO,k4,lay=b1w2.4b.8w2.4b1
side wall;1;s#cfab81;-;-;w;no
> 2079 W
Basil Viet Kitchen;1;s#1f4a3a;#1f4a3a;#f1e7cd;g;k2,tr#7a2a22
> 2079 S
Basil Viet Kitchen;1;s#1f4a3a;#1f4a3a;#f1e7cd;g;k2,tr#7a2a22
College Inn;.6;s#1f4a3a;#1f4a3a;#e4c06a;l;k4,tr#7a2a22,lay=i.3D1.7i.3
College Inn Pub;1;s#1f4a3a;#1f4a3a;#f1e7cd;l;k2,tr#7a2a22,bl=PUB/#7a2a22/#f1e7cd
Café Happy;1;s#1f4a3a;#7a2a22;#f7ecd2;L;k2,tr#7a2a22
# ---------------- The Ave, west side, north to south
> 20264 E
Oasis Antique Rugs;1;s#d9cfbc;#6d1f22;#f2dfae;g;k3
Havn;1;s#d9cfbc;-;#23262a;w;t=havn,k3,fr#1f2123
> 20263 E
Nook & Cranny Books;1;b#4c4f52;#e9e2cf;#2c4a3c;l;k1,sl#8a5a38
> 54509 E
Lasley Violins;.7;b#9a5b45;#2b1d18;#d9a94e;g;k1
R+E Cycles;1;b#9a5b45;#1d2f4d;#ffffff;B;k1,u=BICYCLES,bl=R+E/#c4262c/#ffffff
> 54512 E
Danaca Design;1;b#a06a4a;#23262a;#cfd6d8;w;k1,u=JEWELRY STUDIO
Insideout Yoga;.8;b#a06a4a;-;#f0ead8;w;k4
The Audio Connection;1.1;b#a06a4a;#17181a;#d8b04a;O;k1
> 54552 E
Lady Neptune;.8;b#6a4f45;#2c4f55;#e9f0ea;L;k4,sl#2f3336
Abe Law Firm;.6;b#6a4f45;-;#e9e4d8;w;k4,sl#2f3336
Herkimer Coffee;1.1;b#6a4f45;#17181a;#f0ede4;O;k6,sl#2f3336,u=ROASTERS
> 188 E
Seattle Records;1;b#a35f49;#1b1b1d;#f0b429;B;k1,p
Bhakti Chakora Ashram;.8;b#a35f49;#d9862c;#fff4dc;g;k4
Persepolis Grill;1.1;b#a35f49;#1f4f8a;#f3dc9a;g;k2,aw#1f4f8a
> 185 E
Sweetpea's Cakes;1;w#c9d6c2;#f4e3ea;#4f7a4a;L;k6,fr#ffffff
> 178 E
Fancy Plants;1;w#7f9277;#2f4a35;#f1ecd8;s;k1,fr#ffffff
> 174 E
U-District Grocery;1;w#b7ad9a;#b3261e;#ffffff;O;k1
> 3117 E
Centerstage Dance Shop;1.1;s#dfe7e9;#2b2d30;#f2c6d4;L;k0
Classic & Classy Dog Spa;1;s#dfe7e9;#5b3f7a;#f4eeda;O;k4
apartment lobby;.8;s#dfe7e9;-;#2b2d30;w;t=5263,k4,lay=b.4W1.4b.2d1.9b.2W1.4b.4,gl
Xi'an Noodles;1.2;s#dfe7e9;#b01c20;#f8e2a0;g;k2
> 3161 E
Shawarma King;1;b#5f4238;#1d1d20;#f1c232;O;k2,sl#8a7a66
Supreme Cutz;.8;b#5f4238;#20242b;#e4e8ea;B;k4,sl#8a7a66
apartment lobby;.7;b#5f4238;-;#e9e4d8;w;t=5237,k4,lay=b.4W1.4b.2d1.9b.2W1.4b.4,sl#8a7a66
Purity Medical Spa;1;b#5f4238;#f1f1ec;#5a8f86;w;k4,sl#8a7a66
vacant;.9;b#5f4238;-;-;w;k7,sl#8a7a66
> 3003 E
University Used Tires;1;s#c8c0ae;#23262a;#f3cf3a;B;k1,lay=b.3g2.8b.3d1b.3
> 4120 E
Village Sushi;1;s#d9d2c2;#1c1c1e;#e44a38;g;k2,aw#1c1c1e
> 3115 E
Late Night Kitchen;8.4;s#e2dccb;#1b1c1f;#f0b93c;O;k2,aw#a3262a,tr#5a4038
Westman's Bagel & Coffee;10.4;s#e2dccb;#23262a;#f2ead6;l;k6,tr#5a4038
911 Driving School;10.5;s#e2dccb;#c4262c;#ffffff;O;k4,tr#5a4038
> 3115 S
side wall;7.9;s#e2dccb;-;-;w;no,tr#5a4038
Jie Bakery;9.7;s#e2dccb;#f0d9a6;#7a3a1f;g;k6,tr#5a4038
Late Night Kitchen;9.7;s#e2dccb;#1b1c1f;#f0b93c;O;k2,aw#a3262a,tr#5a4038
> 159 E
Jack in the Box;1;s#d8cdb8;-;-;w;k7
> 158 E
Cedar's;1;s#d9b88a;#7a2a22;#f4e2ae;L;k2,u=INDIAN AND MIDDLE EASTERN
> 4302 E
Joy Mini Mart;1;m#9aa0a2;#c32a2a;#ffffff;O;k1,aw#20603a
> 4303 E
Burritos California;1;b#efece4;#f3c531;#b3261e;e;k2,tr#b3261e
> 4304 E
dentist;1;p#d9d6cf;-;-;w;job
street door;.32;s#d9d6cf;-;-;w;k4,lay=b.2D1.2b.2
> 4305 E
Jewel of India;1;s#efeade;#a32024;#f6e0a0;L;k2,aw#a32024
> 4306 E
Tweedy & Popp;1;s#8e9694;#f1e9d4;#b3261e;l;k1,tr#a3302a,u=ACE HARDWARE
> 2720 E
Ding Tea;1;b#8a7763;#e8e2d2;#b3261e;O;k6,fr#2f6a4a
Top Hair Studio;.9;b#8a7763;#1b1b1e;#e6e2da;w;k4,fr#2f6a4a
vacant;1;b#8a7763;-;-;w;k7,fr#2f6a4a
> 37 E
Bank of America;1;b#5b4538;-;#ffffff;W;t=BANK OF AMERICA,k4,lay=b.8W3b.6W3b.6d2b.8
side windows;1;b#5b4538;-;-;w;k4,lay=b.8W3b.8W3b.8
parking;.65;b#8d8378;-;-;w;job
> 37 S
Bank of America;1;b#5b4538;-;#ffffff;W;t=BANK OF AMERICA,k4,lay=b1W3b1W3b1
> 146 E
Costa's;1;x#1f8a86;#ece3cb;#1f5f86;g;k2,lay=i.3w2.8i.25r1.6i.25w2.8i.3,u=RESTAURANT
> 146 N
George Coffee and Pastries;1;x#1f8a86;#ece3cb;#3a2c22;L;k6
Adelaide Apartments;.7;x#1f8a86;-;#ece3cb;g;t=ADELAIDE,k4,lay=b.5D1.8b.5
> 151 E
Avole;1;b#96694c;#2a2420;#d9a94e;g;k6,u=ETHIOPIAN COFFEE
Bobalust;1;x#1b1c1e;#1b1c1e;#ffffff;O;k6,ne
> 143 E
Mayuri Express;1;x#1f1f21;#1f1f21;#f0b93c;L;k1,u=INDIAN GROCERY
> 144 E
Al's Music & Games;1;x#1c1d1f;#1c1d1f;#ffffff;O;k1,p
Chuanzong Red Pepper;1;s#c4231d;-;#ffffff;g;t=RED PEPPER,k2
> 139 E
Thai Tom;.8;l#2b211c;#171310;#5fae3f;g;k6,lay=i.25w2i.2D1i.25
Aladdin Falafel;.9;x#d9d2bd;#f2c230;#b3261e;e;k6,u=CORNER
Time Bistro;1;s#d6cdb6;#8f1f22;#f7e7bd;L;k2,aw#6a6f70
Master Bing;1;s#d6cdb6;#c4261d;#ffffff;O;k6,aw#6a6f70
vacant;.8;x#8d9296;-;-;w;k7,aw#a3262a
> 145 E
Sinners Pizza;1;x#1f1b1b;#7d1417;#f3ece0;B;k2,ne
> 149 E
Tea Republik;1;l#22303f;#22303f;#efe8d6;g;k6,fr#efe8d6
Carmelo's Tacos;1;s#34373a;#f2c230;#b3261e;e;k6,dr#b3261e
> 141 E
Taste of Xi'an;1;x#efece4;-;#b8231f;g;k2,bl=NOODLES/#b8231f/#ffffff
> 148 E
Dream Clinic;.7;b#7c4a3b;#e8efe9;#2f7a5c;w;k4,tr#d2c6ae
University Smoke Shop;1;b#7c4a3b;#1d1f22;#f08a2c;O;k1,ne,tr#17181a
Deep Roots;1;b#7c4a3b;#16181b;#e23a4a;g;k4,ne,u=TATTOO AND PIERCING,tr#17181a
U:Don;1;b#7c4a3b;#f1ead8;#23262a;g;k2,u=FRESH JAPANESE NOODLE,tr#17181a
> 142 E
Don't Yell At Me;1;b#7c4a3b;#f5f5f2;#23262a;O;k6,tr#e9e7e0
Chuan House;1;b#7c4a3b;#1a1a1c;#e0392f;g;k2,tr#17181a
> 140 E
HB Hair Salon;1;k#e6ddc7;#25282c;#ffffff;w;k4,aw#2f5f9c
Egg Street;.8;k#e6ddc7;#f2c230;#23262a;e;k6,aw#2f5f9c
Seattle Best Tea;1;k#e6ddc7;#b1232c;#ffffff;g;k6,aw#2f5f9c
Chase;1.2;k#e6ddc7;#1a5ea8;#ffffff;W;t=CHASE,k4,aw#2f5f9c,bl=CHASE/#1a5ea8/#ffffff
> 140 S
TP Tea;.8;k#e6ddc7;#d9b98a;#ffffff;O;k6,aw#2f5f9c
Chase;1.8;k#e6ddc7;#1a5ea8;#ffffff;W;t=CHASE,k4,aw#2f5f9c,lay=i.4w2.6i.3w2.6i.3d2i.4
> 120 E
Raising Cane's;1;x#f0ede4;-;#c8202c;L;k2,fr#b3202a,aw#c8202c,u=CHICKEN FINGERS
> 120 N
Raising Cane's;1;x#f0ede4;-;#c8202c;L;k2,fr#b3202a,aw#c8202c
dining room;1;x#f0ede4;-;-;w;k2,fr#b3202a,aw#c8202c
> 114 E
Mee Sum Pastry;1;x#f0eee6;#17181a;#ffffff;O;k6
Slow Love Vintage;.9;x#79bfe3;#79bfe3;#ffffff;s;k0
Pink Gorilla;1;x#79bfe3;#79bfe3;#f04a93;e;k1,bl=GAMES/#f04a93/#ffffff,ne
> 123 E
Just Poké;1;s#c9ab82;#e9f2ef;#1f7f86;O;k6
Shawarma King;1;s#c9ab82;#1d1d20;#f1c232;O;k2
> 112 E
Earl's on the Ave;1;x#1a1b1e;#1a1b1e;#ffffff;B;k2,aw#4b2e83,ne
> 111 E
Davis Optical;1;x#2b62a6;#2b62a6;#ffffff;l;k4,tr#1f4f8c,lay=i.3w3i.3r1.5i.3w3i.3
> 115 E
vacant;1;x#2a2c2f;#8e79ad;-;w;k7,aw#6d8a6c
vacant;1;x#2a2c2f;#8e79ad;-;w;k7
> 119 E
vacant;1.2;s#e6dcc4;-;-;w;k7,aw#1b1c1e
theatre doors;.8;s#e6dcc4;-;-;w;k7,lay=b.5D3.6b.5,aw#1b1c1e
> 117 E
Qing Shu;1;l#8b8f90;#f3f0e8;#b8231f;g;k2
Tight Cuts;1;l#8b8f90;#23262a;#d9322b;B;k4
> 110 E
University Psychic;.6;s#5f2230;#1f6a4a;#f3e6b0;L;k7
Nasai Teriyaki;1;s#5f2230;#f3eee2;#b3261e;O;k2,aw#b3261e
Four Corners Art & Frame;1;s#5f2230;#2b3d52;#f0ead8;l;k1
The Wooly Mammoth;1;s#c4694f;#1d1e20;#f0ead8;g;k1,aw#1d1e20
Sweet Alchemy;1;s#c4694f;#1d1e20;#e0b456;L;k6,aw#1d1e20
> 110 S
Alley Cat Lounge;.8;s#c4694f;#1d1e20;#e6dfcf;s;k2,aw#1d1e20
Samir's Mediterranean Grill;1;s#c4694f;#1d1e20;#f0ead8;g;k2,aw#1d1e20
Sweet Alchemy;.8;s#c4694f;#1d1e20;#e0b456;L;k6,aw#1d1e20
> 2203 E
24 Hr Market;1;x#1f5f66;#f1c232;#b3261e;O;k1,aw#e0772c,u=FLOWERS AND GIFTS
Núodle Express;1;s#cfc7b8;#1d1e20;#ffffff;O;k2
Bite and Bento;1;s#cfc7b8;#26282b;#f3ead2;L;k2
> 2203 N
Muse Crush;.7;x#1f5f66;#f3d6df;#7a2a4a;L;k4
Cedars of Lebanon;1;x#1f5f66;#f0ead8;#1f6d3a;g;k2
24 Hr Market;1;x#1f5f66;#f1c232;#b3261e;O;k1,aw#e0772c
> 2206 E
Sam's Smokes;.7;s#3f6d9c;#1f2226;#ffffff;O;k1
Call A Chicken;1;s#3f6d9c;#f0c52e;#23211c;e;k2
> 2208 E
Pho Shizzle;1;r#8f9698;#1c1d1f;#f1c232;e;k2
side door;.35;s#8b8f90;-;-;w;no
Chipotle;1;s#9a9c9a;#5c1a16;#ffffff;W;t=CHIPOTLE,k2,bl=C/#5c1a16/#ffffff
> 3875 E
H Mart grab & go;1;x#17181a;#17181a;#ffffff;O;k6
BB's Teriyaki;1;l#c4c6c2;#e3b420;#a3201f;e;k2
Seattle Nail Studio;.7;s#8d5a45;#f3d6df;#5a2d82;O;k4
Barbershop;.7;s#8d5a45;#22314d;#ffffff;l;k4
Finn MacCool's;1.1;l#123524;#123524;#e0b456;g;k2,tr#17181a,bl=PUB/#123524/#e0b456
> 3874 E
Poke Bay;1;w#a996c4;#f4f1f7;#3a86c4;e;k6,fr#efa9bf
Mama;.8;w#a996c4;#b3261e;#ffffff;L;k2,fr#efa9bf
> 3877 E
Byrek & Baguette;1;x#33363a;#33363a;#ffffff;l;k6
K Hair Salon;1;x#33363a;#f1c232;#23211c;O;k4
> 3876 E
Open Flight Studio;1;s#1f4a3a;#1f4a3a;#f0e8d2;w;k4,aw#1f4a3a
Ave Mart;1;s#17181a;#17181a;#f1c232;O;k1,ne
> 2204 E
Café On The Ave;1;p#191a1c;#191a1c;#ffffff;g;k2,sl#191a1c,lay=i.3g2.6i.2d1.9i.2g2.6i.3
> 2204 S
Café On The Ave;1;p#191a1c;#191a1c;#ffffff;g;k2,sl#191a1c
> 2187 E
vacant;1;b#9a4a38;-;-;w;k7,fr#17181a
> 2187 N
Sizzle & Crunch;1;b#9a4a38;#e5e0d4;#b3261e;e;k2,fr#17181a
kitchen;1;b#9a4a38;-;-;w;no
corner shop;1;b#9a4a38;-;-;w;k7,fr#17181a
> 3882 E
IJ Sushi Burrito;1;b#7e4034;#1d2024;#ffffff;B;k6,aw#f0efe8,tr#e3d8bf
Boba Up;.8;b#7e4034;#e8f1f4;#d9487f;e;k6,tr#e3d8bf
> 3878 E
Aladdin Gyro-cery;1;b#7e4034;#1f6d3a;#f4d44a;O;k1,tr#e3d8bf
Aladdin CharBurger;1;b#7e4034;#f1c232;#b3261e;e;k2,tr#e3d8bf
> 3880 E
Big Time Brewery;1;b#c6a77d;#203a2e;#e0b456;g;k2,fr#2a5a9a,dr#a3201f,bl=ALEHOUSE/#1f5a3c/#f0e2b4,u=BREWERY AND ALEHOUSE
> 107 E
The BoB;1;b#c6a77d;#17181a;#ffffff;O;t=the BoB,k2,aw#17181a
Yu Sushi & Katsu;1;b#c6a77d;#d9662b;#ffffff;g;k2
> 106 E
street door;.36;b#94604b;-;-;w;k7
qa;1;b#5c5048;-;-;w;job
> 105 E
offices;1;r#6f787b;-;-;w;k4,fr#3a4a44
offices;1;r#6f787b;-;-;w;k4,fr#3a4a44
> 4243 E
Drama Scene Shop;1;b#b8683c;#4b2e83;#ffffff;W;k7,lay=b.6g3.2b.6g3.2b.6d1b.6
# ---------------- Brooklyn Avenue
> 2778 E
Sip House;1;b#4d5358;#f1ece0;#23262a;w;k6,sl#33373a
> 158 S
Cedar's;1;s#d9b88a;#7a2a22;#f4e2ae;L;k2
garden wall;1;s#d9b88a;-;-;w;no
> 2717 E
Itadakimasu;1;w#c8bca4;#a32024;#ffffff;g;k2,aw#a32024
> 2714 E
Hobo Bird;1;s#e4e2dc;#2f7a86;#fbe7b0;e;k1,u=TOYS
> 2709 E
Slurp Station;1;w#33363a;#c4261d;#ffffff;O;k2,u=ABURASOBA
> 4121 E
lobby;1;b#5a4a42;-;-;w;k4,sl#2f3336
Domino's;.8;b#5a4a42;#1a5ea8;#ffffff;O;k6,bl=PIZZA/#c4262c/#ffffff
> 4218 W
Safeway;1;b#5b5f63;#efeee9;#c4262c;W;t=SAFEWAY,sg=.8,k1,lay=b.5W3.2b.3W3.2b.3d3.4b.3W3.2b.5
HERE Seattle;.5;b#5b5f63;-;#ffffff;w;t=HERE,k4,sl#2f3336
bike room;.8;b#5b5f63;-;-;w;k4,lay=b1w3b1w3b1
leasing;.6;b#5b5f63;-;-;w;k4,sl#2f3336
> 4099 W
KeyBank;1;p#23282c;#b3202a;#ffffff;W;k4,sl#23282c
The M;.6;p#23282c;-;#ffffff;w;t=THE M,k4,sl#23282c
corner glass;1;p#23282c;-;-;w;k4
> 4099 S
CoCo Fresh Tea & Juice;1;p#23282c;#f08a2c;#ffffff;e;t=CoCo,k6,sl#23282c
lounge;1.4;p#23282c;-;-;w;k3,sl#23282c
> 4216 E
The Alley;1;c#e7ebec;#1d2226;#f3c531;O;k6,sl#cfd9de
oLiv;1;c#e7ebec;-;#2b3a44;w;t=oLiv,k4,sl#cfd9de,lay=b.4W3b.2d2.2b.2W3b.4
> 2252 W
University Laundry Center;1;b#a5694f;#f1f1ec;#1d5fae;O;k4
vacant;1;b#a5694f;-;-;w;k7
entrance;.7;b#a5694f;-;-;w;k4,lay=b.6D1.8b.6
> 2241 E
Graduate Hotel;1;p#3a2a4e;-;#f0e6d0;g;t=GRADUATE,k3,lay=b.4W3b.3d3b.3W3b.4,sl#2b2138
Poindexter;1;p#3a2a4e;#2b2138;#f3c98a;L;k6
lounge;1;p#3a2a4e;-;-;w;k3
> 2241 S
Genghis Cohen;1;p#3a2a4e;#2b2138;#e23a4a;e;k2,ne
lounge;1;p#3a2a4e;-;-;w;k3
Poindexter;1;p#3a2a4e;#2b2138;#f3c98a;L;k6
> 118 N
My Favorite Deli;.9;x#e8dfc6;#f1ead8;#b3261e;e;k1,aw#8c1d22
theatre;1.7;x#8a3b2a;-;-;w;k7,lay=b1W2b1W2b1
Edge of the Circle Books;.9;x#e8dfc6;#2a2140;#e9dfc6;g;k1,aw#3a2f57
Leon Coffee House;.8;x#e8dfc6;#2b2622;#e0b456;g;k6,aw#2b2622
> 118 W
Neptune Music Co.;1;x#e8dfc6;#e8e2cf;#23262a;O;k1,aw#8c857a
vacant;1;x#e8dfc6;-;-;w;k7
stage door;1;x#e8dfc6;-;-;w;no
> 2200 S
Brooklyn Ave Dental;1;b#c7a98d;#e6ebee;#1d5fae;w;k4,aw#2f5f86
The Ugly Mug;1;b#c7a98d;#3a2a20;#f0e4cc;s;k6
> 4313 E
Insomnia Cookies;1;p#33383d;#5b2d8c;#ffffff;e;k6,ne
lobby;1;p#33383d;-;-;w;k4,sl#24282b
> 2184 N
Saigon Deli;1;s#e9e7e0;#f1c232;#b3261e;O;k6,aw#1f6d3a
Little Thai;1;s#e9e7e0;#5a2d82;#f6e3a1;L;k2,aw#5a2d82
Korean Tofu House;1;s#e9e7e0;#b5361f;#ffffff;O;k2,aw#7a1f1c
> 4369 W
Shake & Stack Burgers;1;b#6b4a3a;#c4262c;#ffffff;e;k2,sl#2f3336
Lee's Kitchen;1;b#6b4a3a;#23262a;#f1c232;g;k2,sl#2f3336
> 4369 S
Lee's Kitchen;1;b#6b4a3a;#23262a;#f1c232;g;k2,sl#2f3336
GuoC100;1;b#6b4a3a;#f3f0e8;#d9487f;O;k6,sl#2f3336
# ---------------- NE 45th Street
> 2240 S
Macu Tea;1;p#3b4448;#f3f0e8;#2f7a5c;O;k6,sl#2b3033
offices;1;p#3b4448;-;-;w;k4,sl#2b3033
> 3895 S
Mikiya Wagyu Shabu House;1;b#4c4a48;#1a1a1c;#d9a94e;g;k2,sl#2b2d2f
Ice Monster;.8;b#4c4a48;#f3f6f8;#2f7fae;e;k6,sl#2b2d2f
Residence Inn;1.2;b#4c4a48;-;#ffffff;w;t=RESIDENCE INN,k3,sl#2b2d2f,lay=b.4W3b.3d2.4b.3W3b.4
> 2099 N
Woven by Toyota;1;p#23292c;-;#ffffff;w;k4,gl
Kitanda;1;p#23292c;#f1c232;#1f5a3c;O;k6,gl
WSECU;1;p#23292c;#1f8a6a;#ffffff;W;k4,gl
> 2098 N
32 Good Reasons;1;c#d9d7d0;#f3f6f8;#1d5fae;O;k4
offices;1.4;c#d9d7d0;-;-;w;k4,lay=b.6W3b.5d2b.5W3b.6
> 4348 N
Spirit Halloween;1.6;s#dcdad3;#17181a;#f08a2c;e;t=SPIRIT HALLOWEEN,sg=.8,k1,lay=b2W4b1d3b1W4b2
stock room;1;s#dcdad3;-;-;w;no
> 4348 W
Artist & Craftsman Supply;1;s#dcdad3;#c4262c;#ffffff;O;k1
stock room;1;s#dcdad3;-;-;w;no
> 2260 S
FedEx Office;1;s#e2d8c2;#f4f3ee;#4b2e83;W;t=FedEx Office,k4
My Foot Massage;1;s#e2d8c2;#2f7a86;#ffffff;L;k4
> 3903 S
Blue Moon Tavern;1;l#23303c;#23303c;#f3e3a0;L;k2,ne,bl=TAVERN/#1d4f91/#f6e39a
Ladd & Lass Brewing;1;b#7a4c3a;#1f2a30;#f0ead8;O;k2
# ---------------- Roosevelt Way, 11th and 12th
> 4461 W
U District Eats;1;s#4c5054;#f1c232;#23262a;O;k6
Wing Xscape;1;s#4c5054;#c4261d;#ffffff;e;k6
> 3844 W
Spotted Owl Berger;1;b#6b5a50;#2f4a35;#f0e2b4;g;k1,sl#2f3336
Noah Salon;1;b#6b5a50;#1b1b1e;#ffffff;w;k4,sl#2f3336
Emerald City Massage;1;b#6b5a50;#1f6a4a;#ffffff;L;k4,sl#2f3336
> 3431 E
Taste of India;1;s#d8a35c;#a32024;#f6e0a0;L;k2,aw#a32024,u=TANDOORI AND CURRY
> 3513 W
Seattle Acupuncture;1;w#c9d0c6;#f1ede0;#2f6a4a;l;k4
> 3509 W
Keytime;1;w#e4d9bd;#23262a;#f0ead8;O;k4,u=MUSIC LESSONS
> 3532 W
Roosevelt Auto Body;1;b#a88a6a;#1d3f7a;#ffffff;B;k1,lay=b.4g3.2b.3g3.2b.3d1b.4
> 3357 E
Animal Eye Clinic;1;s#dfd9c9;#2f5f86;#ffffff;w;k4
Chinook Book;1;s#dfd9c9;#2f7a5c;#ffffff;O;k4
> 3407 E
Sueños de Salsa;1;s#d9d4c6;#b3261e;#f7dc74;L;k4,u=DANCE STUDIO
> 3382 E
Cooperative Children's Center;1;s#dcd9cf;#f1c232;#2f5f86;e;k4
play room;1;s#dcd9cf;-;-;w;k4
> 3383 E
Pierced Hearts;1;s#2a2b2d;#17181a;#e23a4a;g;k4,ne,u=TATTOO PARLOR
The Monkey Pub;1;s#7a4a2c;#1f3d2c;#f1c84a;e;k2,ne
Pizza Pi;1;s#2f6a4a;#2f6a4a;#f6e3a1;e;k2,u=VEGAN PIZZERIA
> 3240 W
Hal's Motor Clinic;1;s#d9cfba;#1d4f91;#ffffff;B;k1,lay=b.4g3b.3g3b.3d1b.4
> 3237 W
Laughs Comedy Club;1;s#5d6066;#17181a;#f3c531;e;k2,ne,bl=LAUGHS/#c4262c/#ffffff
> 3230 W
Amazing Thai Cuisine;1;s#e2dfd5;#5a2d82;#f6e3a1;L;k2,aw#5a2d82
Sun Rise Massage;.7;s#e2dfd5;#f1c232;#a3201f;O;k4
> 3222 W
Paws Cat City;1;b#6f6a62;#f08a2c;#ffffff;e;k4,sl#2f3336,u=ADOPTION CENTER
lobby;.7;b#6f6a62;-;-;w;k4,sl#2f3336
Mina's Matcha;1;b#6f6a62;#5c7f4a;#f7f3e2;L;k6,sl#2f3336
> 109 W
Forrest-Pruzan Collective;.8;s#e4e2dc;#23262a;#e9e4d8;w;k4
Scarecrow Video;1.3;s#e4e2dc;#1c2b4a;#f3c531;e;k1,aw#1c2b4a,sg=.6
> 463 E
Roosevelt Chiropractic;1;s#7c8894;#f1f1ec;#2f5f86;w;k4
> 2848 E
University District Food Bank;1.4;b#a9573f;#2f7a3b;#ffffff;O;k1,sl#2f3336
lobby;1;b#a9573f;-;-;w;k4,sl#2f3336
> 2786 W
Planned Parenthood;1;s#e8e6e0;#1d5fae;#ffffff;w;k4
Bnails;.7;s#e8e6e0;#f3d6df;#a8396b;L;k4
> 2808 S
Timeless Tea;1;s#cfc7b6;#3a5a44;#f3e8cc;L;k6,aw#3a5a44
Mei Mei Cafe;1;s#cfc7b6;#b3261e;#ffffff;g;k2,aw#b3261e
Ted Brown Music;1.2;s#cfc7b6;#17181a;#f3c531;B;k1,aw#17181a
> 2753 E
Lotus Massage Spa;1;s#d9d2c2;#8a3a5a;#ffffff;L;k4
> 2755 E
Gyro Sababa;1;s#ecebe6;#1d5fae;#f1c232;e;k2,aw#1d5fae
> 2755 S
Gyro Sababa;1;s#ecebe6;#1d5fae;#f1c232;e;k2,aw#1d5fae
vacant;1;s#ecebe6;-;-;w;k7
> 2757 W
University Volkswagen;2;m#eef0f0;#eef0f0;#0f3f86;W;t=UNIVERSITY VOLKSWAGEN,k5,sg=.6,lay=b.5W4b.2W4b.2W4b.2d2.4b.2W4b.2W4b.5
service;1;m#eef0f0;-;#0f3f86;w;t=SERVICE,k5,lay=b.6g3.4b.5g3.4b.6
> 2750 E
Audi Seattle;1.4;m#2a2d2f;-;#ffffff;w;t=Audi,k5,sg=.9,lay=b.4W4b.15W4b.15W4b.15d2.4b.15W4b.15W4b.15W4b.4
service;1;m#9aa0a2;-;-;w;k5,lay=b1g3.4b1g3.4b1g3.4b1
> 150 E
Trader Joe's;1;s#ece8dc;#b3261e;#ffffff;L;t=TRADER JOE'S,sg=.75,k1,lay=b2w3b1d3b1w3b2w3b2
> 147 E
CoMotion;1;p#8fa6bb;-;#ffffff;w;t=CoMotion,k4,gl
Sunright Tea Studio;.8;p#8fa6bb;#f1ece0;#c4662c;L;k6,gl
offices;1.4;p#8fa6bb;-;-;w;k4,gl
> 2246 W
University Mazda;1.4;m#e9e8e4;#23262a;#ffffff;W;t=UNIVERSITY MAZDA,k5,lay=b.4W4b.2W4b.2d2.2b.4
service;.7;m#e9e8e4;-;-;w;k5,lay=b.6g3.4b.6
> 2255 E
Every Nation Church;1;s#ece8dc;#2b2d30;#ffffff;w;k4
Varsity shops;1;s#ece8dc;-;-;w;k7,fr#b03a30
> 2255 W
Starkel Nutrition;1;s#ece8dc;#f1f1ec;#2f7a5c;w;k4,fr#b03a30
University Business Center;1;s#ece8dc;#2b3a4e;#ffffff;w;k4,fr#b03a30
Arepa Venezuelan Kitchen;1;s#ece8dc;#f1c232;#1d3f8a;e;k2,fr#b03a30
RET Physical Therapy;1;s#ece8dc;#f1f1ec;#1d5fae;w;k4,fr#b03a30
> 3927 N
Smoke Vape & Glass;1;s#e4e2dc;#17181a;#57d0c0;O;k1,ne
Beer & Wine;1;s#e4e2dc;#7a1f2a;#ffffff;L;k1
The Joint;1;s#e4e2dc;#1f6a3a;#ffffff;O;k4
Donut Factory;1;s#e4e2dc;#f3a6c4;#7a2a1e;e;k6
Subway;1;s#e4e2dc;#1f7a3b;#f7d52e;O;k6
> 2097 S
Circle K;1;s#f0eee6;#c4262c;#ffffff;e;k1
> 2108 E
Food Mart;1;s#ecebe6;#1d5fae;#ffffff;O;t=FOOD MART,k1
> 2130 N
Brush Dental;1;p#7d868e;#f1f1ec;#2f8f9a;w;k4,sl#33383c
lobby;1;p#7d868e;-;-;w;k4,sl#33383c
> 2120 E
Sugar Plum Day Spa;1;p#7d868e;#6d2a5a;#f6e3ec;L;k4,sl#33383c
lobby;.7;p#7d868e;-;-;w;k4,sl#33383c
Discover Health;1;p#7d868e;#f1f1ec;#2f7a5c;w;k4,sl#33383c
offices;.8;p#7d868e;-;-;w;k4,sl#33383c
> 2129 S
Welcome Nails;1;p#a43a35;#f7e3e8;#a8396b;O;k4
lobby;1;p#a43a35;-;-;w;k4
> 2129 E
offices;1.4;p#a43a35;-;-;w;k4
Trinity Market;1;p#a43a35;#1f5a3c;#ffffff;O;k1
> 2221 E
Watertown Hotel;1;c#7d8287;-;#ffffff;w;t=WATERTOWN,k3,sl#2f3336,lay=b.5W3b.3d2.4b.3W3b.5
lounge;1;c#7d8287;-;-;w;k3,sl#2f3336
> 153 E
Jack Straw Cultural Center;1;w#33475c;#e9e4d8;#23303c;l;k4
> 2161 E
University Inn;1.2;c#4f79b8;-;#ffffff;w;t=UNIVERSITY INN,k3,lay=b.5W3b.3d2.2b.3W3b.5
Portage Bay Cafe;1;c#4f79b8;#f1ece0;#2f7a86;e;k2,aw#2f7a86
> 2156 W
Little Duck;1;s#e9e6dc;#f1c232;#23262a;e;k2
Campus Cleaners;1;s#e9e6dc;#1d5fae;#ffffff;O;k4
> 2760 E
Jian Beef Noodles;.7;b#6a5a52;#8f1f1c;#f8e2a0;g;k2,sl#2f3336
lobby;1;b#6a5a52;-;-;w;k4,sl#2f3336
units;1.2;b#6a5a52;-;-;w;k4
> 2751 W
Manager's Pizza;1;w#8a6a5a;#c4262c;#ffffff;e;k6
> 2733 W
Hiroshi's Poke;1;b#5a4a42;#1d2f4d;#f1ece0;O;k6,sl#2f3336
Kiki Bakery;1;b#5a4a42;#f3dfe4;#7a3a2a;L;k6,sl#2f3336
> 4374 S
SoundBio Lab;1;b#5f646a;#23262a;#57d0c0;w;k4
lobby;1;b#5f646a;-;-;w;k4,sl#2f3336
> 156 S
Muddy Waters;1;b#3f4449;#3a2c22;#f0e4cc;s;k6,sl#2f3336
lobby;1;b#3f4449;-;-;w;k4,sl#2f3336
> 3893 N
7-Eleven;1;b#44484b;#f4f1ea;#1b7a43;O;k1,sl#2f3336
lobby;1;b#44484b;-;-;w;k4,sl#2f3336
# ---------------- 15th Avenue and NE 42nd Street
> 164 S
Toasted. Bagels & Coffee;1;b#5c5f62;#f1e3c0;#7a3a1f;O;t=TOASTED.,k6,sl#2f3336
lobby;1;b#5c5f62;-;-;w;k4,sl#2f3336
> 3898 S
MOD Pizza;1;b#8f452f;#17181a;#f2ede0;B;k2,sl#3a3d3f
Navy Career Center;.7;b#8f452f;#1c2b4a;#f1c84a;l;k4,sl#3a3d3f
Kong Tofu House;1;b#8f452f;#c4261d;#ffffff;O;k2,sl#3a3d3f
`;
