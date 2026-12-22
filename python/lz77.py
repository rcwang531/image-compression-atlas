# %% Find the longest earlier match ¦ 找最长的历史匹配
# > Look back through the text and see how far the coming characters repeat something. ¦ 往回看已处理的文本，看接下来的字符能和哪里重复多长。
import show

def longest_match(text, pos, window=20):
    best_distance, best_length = 0, 0
    for distance in range(1, min(pos, window) + 1):
        length = 0
        while pos + length < len(text) and text[pos + length] == text[pos + length - distance]:
            length += 1
        if length > best_length:
            best_distance, best_length = distance, length
    return best_distance, best_length

text = "banana_bandana_banana"
distance, length = longest_match(text, 7)
print(f"at position 7: go back {distance}, copy {length} -> {text[7:7 + length]} ¦ 位置 7：回退 {distance}，复制 {length} 个 -> {text[7:7 + length]}")

# %% Encode ¦ 编码
# > Emit (distance, length) for a repeat of 3 or more, otherwise the plain character. ¦ 重复 3 个以上就写（距离，长度），否则直接写字符。
tokens, rows, pos = [], [], 0
while pos < len(text):
    distance, length = longest_match(text, pos)
    if length >= 3:
        token, step = (distance, length), length
    else:
        token, step = text[pos], 1
    tokens.append(token)
    rows.append([pos, str(token), text[pos:pos + step]])
    pos += step
show.table(["position ¦ 位置", "token ¦ 记号", "stands for ¦ 代表"], rows)
print(len(text), "characters ->", len(tokens), "tokens ¦ 个记号（左边是原字符数）")

# %% Decode: copy from what is already there ¦ 解码：从已有内容里复制
# > Copying one character at a time lets a match overlap itself, like the "ana" in "banana". ¦ 一次复制一个字符，匹配就可以和自己重叠，比如 banana 里的 ana。
out = ""
for token in tokens:
    if isinstance(token, tuple):
        distance, length = token
        for _ in range(length):
            out += out[-distance]
    else:
        out += token
    print(f"{str(token):10} {out}")
print(out == text)

# %% Overlap turns runs into one token ¦ 重叠让长串变成一个记号
# > "Go back 1, copy 9" repeats the last character nine times. ¦ “回退 1，复制 9”就是把最后一个字符重复九次。
print("aaaaaaaaaa ->", ["a", longest_match("aaaaaaaaaa", 1)])
print("abababab   ->", ["a", "b", longest_match("abababab", 2)])
