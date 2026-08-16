#include<cstdio>
#include<cstdlib>
#include<cmath>
#include<cstring>
#include<iostream>

void kmp_pre(char x[], int m, int next[])
{
	int i, j;
	j = next[0] = -1;
	i = 0;
	while(i<m) {
		while(-1!=j && x[i]!=x[j])	j = next[j];
		next[++i] = ++j;
	}
}

void preKMP(char x[], int m, int kmpNext[])
{
	int i, j;
	
}

int main()
{
	
	return 0;
}
