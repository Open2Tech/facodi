/* FACODI independent exercise checks; no CS50 assignment solutions. */
#include <assert.h>
#include <limits.h>
#include <math.h>
#include <stdbool.h>
#include <stdio.h>
#include <stdlib.h>
#include <errno.h>
#include <string.h>

static bool parse_nonnegative(const char *text, int *out) {
    char *end;
    errno = 0;
    long n = strtol(text, &end, 10);
    if (errno || end == text || *end != '\0' || n < 0 || n > INT_MAX) return false;
    *out = (int)n;
    return true;
}
static bool discount(int quantity, int cents, long long *out) {
    if (quantity < 0 || cents < 0 || !out) return false;
    long long subtotal = (long long)quantity * cents;
    /* Round the discount down to a whole cent, avoiding subtotal*90 overflow. */
    *out = subtotal >= 1000 ? subtotal - subtotal / 10 : subtotal;
    return true;
}
static int max(int a, int b) { return a > b ? a : b; }
static bool swap(int *a, int *b) {
    if (!a || !b) return false;
    int x = *a; *a = *b; *b = x;
    return true;
}
static bool mean(const int *data, size_t n, double *out) {
    if (!data || !out || !n) return false;
    double sum = 0;
    for (size_t i = 0; i < n; ++i) sum += data[i];
    *out = sum / (double)n;
    return true;
}
static void matrix_stats(const int m[2][3], int sums[2], double *avg) {
    for (int i = 0; i < 2; ++i) {
        sums[i] = 0;
        for (int j = 0; j < 3; ++j) sums[i] += m[i][j];
    }
    *avg = (sums[0] + sums[1]) / 6.0;
}
struct stats { int min, max; double mean; };
static bool read_stats(FILE *source, struct stats *out) {
    if (!source || !out) return false;
    char line[128];
    double sum = 0;
    size_t n = 0;
    struct stats s = {0, 0, 0};
    while (fgets(line, sizeof line, source)) {
        char *end;
        errno = 0;
        long value = strtol(line, &end, 10);
        if (errno || end == line || value < INT_MIN || value > INT_MAX) return false;
        if (*end == '\n') ++end;
        if (*end != '\0' || (!strchr(line, '\n') && !feof(source))) return false;
        if (!n || value < s.min) s.min = (int)value;
        if (!n || value > s.max) s.max = (int)value;
        ++n; sum += (double)value;
    }
    if (!n || ferror(source)) return false;
    s.mean = sum / (double)n; *out = s;
    return true;
}
static bool report(FILE *in, FILE *out) {
    struct stats s;
    return out && read_stats(in, &s) &&
        fprintf(out, "%d,%d,%.2f\n", s.min, s.max, s.mean) > 0;
}
static FILE *fixture(const char *text) {
    FILE *f = tmpfile(); assert(f);
    assert(fputs(text, f) >= 0);
    rewind(f);
    return f;
}
int main(void) {
    long long cents;
    int n = 0;
    assert(discount(0, 1000, &cents) && cents == 0);
    assert(discount(1, 999, &cents) && cents == 999);
    assert(discount(1, 1000, &cents) && cents == 900);
    assert(discount(1, 1001, &cents) && cents == 901);
    assert(!discount(-1, 1000, &cents));
    assert(!discount(1, -1, &cents));
    assert(!parse_nonnegative("abc", &n));
    assert(!parse_nonnegative("-1", &n));
    assert(!parse_nonnegative("9999999999999", &n));
    assert(parse_nonnegative("2", &n) && n == 2);
    puts("PASS 01 discount/inputs");
    const int m[2][3] = {{2,4,6},{1,3,5}};
    const int edge[2][3] = {{0,-2,2},{-3,0,3}};
    int sums[2]; double avg;
    matrix_stats(m,sums,&avg);
    assert(sums[0] == 12 && sums[1] == 9 && fabs(avg-3.5)<1e-9);
    matrix_stats(edge,sums,&avg);
    assert(sums[0] == 0 && sums[1] == 0 && avg == 0);
    puts("PASS 02 matrix");
    int a=2,b=7, v[]={2,4,6};
    assert(swap(&a,&b) && a==7 && b==2);
    assert(!swap(NULL,&b));
    assert(max(-4,-2)==-2);
    assert(mean(v,3,&avg) && avg==4);
    assert(!mean(v,0,&avg) && !mean(NULL,3,&avg) && !mean(v,3,NULL));
    puts("PASS 03 functions/pointers");
    FILE *in=fixture("2\n4\n6\n"), *out=tmpfile();
    assert(out && report(in,out));
    rewind(out);
    char line[100]; assert(fgets(line,sizeof line,out));
    assert(strcmp(line,"2,6,4.00\n")==0);
    fclose(in); fclose(out);
    in=fixture(""); out=tmpfile(); assert(out);
    assert(!report(in,out) && ftell(out)==0); fclose(in); fclose(out);
    in=fixture("2\nOOPS\n"); out=tmpfile(); assert(out);
    assert(!report(in,out) && ftell(out)==0); fclose(in); fclose(out);
    out=tmpfile(); assert(out);
    assert(!report(NULL,out) && ftell(out)==0); fclose(out);
    puts("PASS 04 file stats");
    return EXIT_SUCCESS;
}
