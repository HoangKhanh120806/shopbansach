package com.example.shopbansach.utils

import android.content.Context
import android.net.Uri
import android.util.Log
import com.example.shopbansach.data.model.Book
import com.example.shopbansach.data.model.Constants
import java.io.BufferedReader
import java.io.InputStream
import java.io.InputStreamReader
import java.util.Locale
import java.util.UUID
import java.util.zip.ZipInputStream

object WordDocumentParser {

    /**
     * Đọc văn bản từ Uri (file .docx hoặc .txt)
     */
    fun extractTextFromUri(context: Context, uri: Uri): String {
        return try {
            val contentResolver = context.contentResolver
            contentResolver.openInputStream(uri)?.use { inputStream ->
                // Kiểm tra xem có phải file zip (.docx) hay không
                val bytes = inputStream.readBytes()
                val isDocx = isZipFile(bytes)
                if (isDocx) {
                    extractTextFromDocxBytes(bytes)
                } else {
                    bytes.toString(Charsets.UTF_8)
                }
            } ?: ""
        } catch (e: Exception) {
            Log.e("WordParser", "Lỗi đọc file từ Uri: ${e.message}")
            ""
        }
    }

    private fun isZipFile(bytes: ByteArray): Boolean {
        // Zip magic number PK.. (0x50 0x4B 0x03 0x04)
        return bytes.size >= 4 &&
                bytes[0] == 0x50.toByte() &&
                bytes[1] == 0x4B.toByte() &&
                bytes[2] == 0x03.toByte() &&
                bytes[3] == 0x04.toByte()
    }

    private fun extractTextFromDocxBytes(bytes: ByteArray): String {
        val sb = StringBuilder()
        try {
            ZipInputStream(bytes.inputStream()).use { zipInput ->
                var entry = zipInput.nextEntry
                while (entry != null) {
                    if (entry.name == "word/document.xml") {
                        val xmlContent = zipInput.readBytes().toString(Charsets.UTF_8)
                        sb.append(parseDocxXml(xmlContent))
                        break
                    }
                    entry = zipInput.nextEntry
                }
            }
        } catch (e: Exception) {
            Log.e("WordParser", "Lỗi giải nén docx: ${e.message}")
        }
        return sb.toString()
    }

    /**
     * Bóc tách các thẻ <w:p> và <w:t> từ word/document.xml
     */
    private fun parseDocxXml(xmlContent: String): String {
        val result = StringBuilder()
        // Tìm các đoạn văn <w:p>
        val paragraphRegex = Regex("<w:p[ >].*?</w:p>", RegexOption.DOT_MATCHES_ALL)
        val textRegex = Regex("<w:t[^>]*>(.*?)</w:t>", RegexOption.DOT_MATCHES_ALL)

        val paragraphs = paragraphRegex.findAll(xmlContent)
        for (paragraph in paragraphs) {
            val pContent = paragraph.value
            val texts = textRegex.findAll(pContent).map { match ->
                // Unescape XML characters
                match.groupValues[1]
                    .replace("&lt;", "<")
                    .replace("&gt;", ">")
                    .replace("&amp;", "&")
                    .replace("&quot;", "\"")
                    .replace("&apos;", "'")
            }.joinToString("")

            if (texts.isNotBlank()) {
                result.append(texts.trim()).append("\n")
            }
        }
        return result.toString()
    }

    /**
     * Phân tích văn bản thô thành danh sách các đối tượng Book
     */
    fun parseTextToBooks(rawText: String): List<Book> {
        if (rawText.isBlank()) return emptyList()

        val lines = rawText.lines().map { it.trim() }.filter { it.isNotEmpty() }
        if (lines.isEmpty()) return emptyList()

        // 1. Thử phân tích theo dạng Dòng phân cách | (Pipe Format)
        val pipeBooks = parsePipeFormat(lines)
        if (pipeBooks.isNotEmpty()) {
            return pipeBooks
        }

        // 2. Thử phân tích theo dạng Thẻ khóa (Key-Value Format)
        return parseKeyValueFormat(lines)
    }

    private fun parsePipeFormat(lines: List<String>): List<Book> {
        val books = mutableListOf<Book>()
        for (line in lines) {
            // Loại bỏ dòng tiêu đề nếu có (ví dụ: Tên sách | Tác giả | ...)
            if (line.lowercase().contains("tên sách") && line.contains("|") && line.lowercase().contains("tác giả")) {
                continue
            }
            if (line.startsWith("---")) continue

            val parts = line.split("|").map { it.trim() }
            if (parts.size >= 3) {
                val title = parts[0]
                val author = parts.getOrNull(1) ?: ""
                val priceStr = parts.getOrNull(2) ?: "0"
                val categoryRaw = parts.getOrNull(3) ?: "Khác"
                val pagesStr = parts.getOrNull(4) ?: "0"
                val stockStr = parts.getOrNull(5) ?: "1"
                val synopsis = parts.getOrNull(6) ?: ""

                val price = parseLong(priceStr)
                if (title.isNotBlank() && price > 0) {
                    val category = matchCategory(categoryRaw)
                    val pages = parseInt(pagesStr)
                    val stock = parseInt(stockStr).coerceAtLeast(1)

                    val bookId = UUID.randomUUID().toString()
                    books.add(
                        Book(
                            id = bookId,
                            title = title,
                            titleLowercase = title.lowercase(Locale.ROOT),
                            author = author,
                            price = price,
                            category = category,
                            pages = pages,
                            stock = stock,
                            synopsis = synopsis
                        )
                    )
                }
            }
        }
        return books
    }

    private fun parseKeyValueFormat(lines: List<String>): List<Book> {
        val books = mutableListOf<Book>()

        var currentTitle = ""
        var currentAuthor = ""
        var currentPrice = 0L
        var currentCategory = "Khác"
        var currentPages = 0
        var currentStock = 1
        var currentSynopsis = ""

        fun saveCurrentBook() {
            if (currentTitle.isNotBlank() && currentPrice > 0) {
                val bookId = UUID.randomUUID().toString()
                books.add(
                    Book(
                        id = bookId,
                        title = currentTitle,
                        titleLowercase = currentTitle.lowercase(Locale.ROOT),
                        author = currentAuthor,
                        price = currentPrice,
                        category = matchCategory(currentCategory),
                        pages = currentPages,
                        stock = currentStock.coerceAtLeast(1),
                        synopsis = currentSynopsis
                    )
                )
            }
            // Reset state
            currentTitle = ""
            currentAuthor = ""
            currentPrice = 0L
            currentCategory = "Khác"
            currentPages = 0
            currentStock = 1
            currentSynopsis = ""
        }

        for (line in lines) {
            if (line.startsWith("---")) {
                saveCurrentBook()
                continue
            }

            val colonIndex = line.indexOf(':')
            if (colonIndex != -1) {
                val key = line.substring(0, colonIndex).trim().lowercase(Locale.ROOT)
                val value = line.substring(colonIndex + 1).trim()

                when {
                    key.contains("tên") || key.contains("tiêu đề") || key == "title" -> {
                        // Nếu đã có thông tin cuốn sách trước đó mà bắt gặp tên mới -> lưu cuốn cũ lại
                        if (currentTitle.isNotBlank()) {
                            saveCurrentBook()
                        }
                        currentTitle = value
                    }
                    key.contains("tác giả") || key == "author" -> {
                        currentAuthor = value
                    }
                    key.contains("giá") || key == "price" -> {
                        currentPrice = parseLong(value)
                    }
                    key.contains("danh mục") || key.contains("thể loại") || key == "category" -> {
                        currentCategory = value
                    }
                    key.contains("trang") || key == "pages" -> {
                        currentPages = parseInt(value)
                    }
                    key.contains("số lượng") || key.contains("tồn kho") || key == "stock" -> {
                        currentStock = parseInt(value)
                    }
                    key.contains("mô tả") || key.contains("tóm tắt") || key.contains("nội dung") || key == "synopsis" -> {
                        currentSynopsis = value
                    }
                }
            } else if (currentSynopsis.isNotBlank()) {
                // Nếu là dòng tiếp theo của Mô tả
                currentSynopsis += "\n" + line
            }
        }

        // Lưu cuốn sách cuối cùng nếu có
        saveCurrentBook()

        return books
    }

    private fun matchCategory(categoryRaw: String): String {
        val trimmed = categoryRaw.trim()
        val found = Constants.BOOK_CATEGORIES.firstOrNull {
            it.equals(trimmed, ignoreCase = true)
        }
        return found ?: "Khác"
    }

    private fun parseLong(str: String): Long {
        val cleanDigits = str.replace(Regex("[^0-9]"), "")
        return cleanDigits.toLongOrNull() ?: 0L
    }

    private fun parseInt(str: String): Int {
        val cleanDigits = str.replace(Regex("[^0-9]"), "")
        return cleanDigits.toIntOrNull() ?: 0
    }
}
